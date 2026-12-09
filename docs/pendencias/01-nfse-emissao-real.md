# 1. NFS-e com emissão real

**Prioridade:** alta · **Porte:** grande · **Depende de:** certificado A1 da empresa e confirmação do município emissor

## 1.1 Onde estamos

| Já pronto | Falta |
|---|---|
| Numeração por série e controle do próximo número | Leiaute atualizado da DPS (grupos **IBS/CBS** da reforma tributária, código NBS) |
| Cálculo do ISS pela alíquota configurada | **Assinatura digital** do XML com o certificado A1 |
| XML da DPS (versão `1.00`) montado pelo Python | **Transmissão** à Sefin Nacional, com autenticação pelo certificado |
| Certificado A1 importado e guardado cifrado | Tratamento do **retorno**: chave de acesso, XML da NFS-e, rejeições |
| Sugestão do código de tributação pelo CNAE | **Cancelamento** e substituição por evento |
| Emissão avulsa, em lote e automática no pagamento | **DANFSe** (PDF da nota) e envio ao cliente |
| Ambiente travado em `simulacao` no servidor | Escolha de ambiente (produção restrita / produção) na tela |

Detalhes do que existe estão em [Notas fiscais (NFS-e)](../08-fiscal-nfse.md).

## 1.2 Antes de começar: confirmar o município

A NFS-e **padrão nacional** é emitida pela Sefin Nacional (Emissor Nacional / API). A Lei Complementar 214/2025 tornou obrigatório o leiaute nacional. Ainda assim, **alguns municípios mantêm sistema próprio** e apenas adaptaram o XML às novas regras (São Paulo é citado como exemplo).

Antes de qualquer código:

1. Consultar no [Portal da NFS-e](https://www.gov.br/nfse) se o município do escritório **emite pelo Emissor Nacional**.
2. Se sim, seguir este plano.
3. Se não, a integração passa a ser com o **webservice da prefeitura**, com outro leiaute e outras regras. A estrutura (assinatura, transmissão, retorno) é parecida, mas o trabalho é por município. Nesse caso, avaliar um **provedor de emissão** (API de terceiros que atende vários municípios) em vez de integrar direto.

## 1.3 Como a emissão real vai funcionar

```
Finax Vision (Node)                Ponte Python                         Sefin Nacional
───────────────────                ────────────                         ──────────────
emitirNotas()
 ├─ valida, numera, calcula ISS
 ├─ python('nfse.transmitir', …) ─► monta DPS (leiaute vigente)
 │                                  assina infDPS (XMLDSig, A1)
 │                                  compacta GZip + Base64
 │                                  POST JSON com mTLS (certificado) ─► valida e autoriza
 │                                  ◄──────────────── chave de acesso + NFS-e (XML) ou rejeição
 ◄─ { status, chave, xml_nfse, mensagens }
 ├─ grava nota: autorizada / rejeitada
 └─ liga à cobrança, registra no histórico
```

Endereços (confirmar na documentação oficial vigente):

| Ambiente | Uso | Endereço base da API |
|---|---|---|
| **Produção restrita** | Testes: mesmas APIs, notas sem valor fiscal | `sefin.producaorestrita.nfse.gov.br` |
| **Produção** | Notas reais | `sefin.nfse.gov.br` |

A comunicação usa **JSON**, autenticação **mTLS** com o certificado ICP-Brasil (A1 ou A3) e o XML da DPS **assinado, compactado em GZip e codificado em Base64**. Os nomes exatos dos campos e das rotas devem ser conferidos no Swagger e no manual de contribuintes da API.

## 1.4 Passo a passo da implementação

### Etapa A — Leiaute atualizado

1. Baixar do Portal da NFS-e os **esquemas (XSD)** e os anexos de leiaute **vigentes** (DPS/NFS-e e regras de validação), além das notas técnicas da reforma tributária. Pela NT 009/2026, os grupos de **IBS/CBS** e as novas validações passaram a ser exigidos a partir de **1º/10/2026**. Algumas fontes trazem datas diferentes, por isso é preciso confirmar o cronograma oficial.
2. Atualizar `_dps()` em `integracoes/ponte.py`:
   - versão do leiaute;
   - grupo **IBS/CBS** (classificação tributária, indicadores da operação, **código NBS** do serviço);
   - campos que hoje estão fixos (`tpRetISSQN`, `regEspTrib`, tributação do ISS) passam a vir da configuração e do serviço.
3. **Validar o XML contra o XSD** antes de enviar (biblioteca `lxml`). Um XML inválido nunca sai do sistema.
4. Novos campos no banco:
   - em `servicos`: `nbs` e classificação IBS/CBS;
   - na configuração fiscal: regime especial e retenção padrão.

### Etapa B — Assinatura

1. Nova ação `nfse.assinar` (ou parte de `nfse.transmitir`) em `ponte.py`.
2. Abrir o certificado com `abrirCertificado()` (Node), que já devolve `.pfx` e senha **só em memória**, e enviar ao Python pelo stdin, como hoje.
3. Assinar o elemento `infDPS` com **XMLDSig**, no algoritmo e na canonicalização exigidos pelo manual, usando uma biblioteca de assinatura XML (por exemplo `signxml` ou `xmlsec`).
4. Conferir a assinatura localmente antes de enviar.

### Etapa C — Transmissão

1. Compactar a DPS assinada (GZip), codificar em Base64 e montar o JSON da requisição.
2. Enviar com **mTLS** usando o certificado como certificado de cliente. Bibliotecas HTTP do Python costumam pedir o certificado em arquivo. Nesse caso, gravar arquivos temporários com permissão restrita e **apagá-los logo depois**, ou usar uma biblioteca que aceite PKCS#12 em memória.
3. Tempo limite e novas tentativas: a ponte hoje tem 25 s. A transmissão pode precisar de mais, com repetição só em falhas de rede, **nunca** quando houve resposta da Sefin.

### Etapa D — Retorno e situação

| Situação nova | Quando | O que o sistema faz |
|---|---|---|
| `processando` | Enviada, sem resposta definitiva | Mostra "em processamento" e consulta de novo depois. |
| `autorizada` | NFS-e gerada | Guarda **chave de acesso** (coluna `notas.chave`, já existe), XML da NFS-e e número. Liga à cobrança. |
| `rejeitada` | Erro de validação | Guarda código e mensagem. Mostra o motivo em linguagem clara e permite corrigir e **reenviar com o mesmo número**. |
| `cancelada` | Evento de cancelamento aceito | Solta a cobrança, como hoje. |

Mudanças no banco: `notas.status` ganha os valores acima, e entram as colunas `xml_nfse`, `numero_nfse`, `mensagem_retorno` e `protocolo`. Veja a migração em [Backup, testes e migrações](05-backup-testes-e-migracoes.md#53-migrações-versionadas).

### Etapa E — Cancelamento, substituição e consulta

1. Ação `nfse.cancelar`: evento de cancelamento assinado, com o motivo escolhido pelo usuário.
2. Substituição de nota (quando o leiaute permitir), para corrigir dados sem cancelar e emitir de novo.
3. Ação `nfse.consultar`: atualiza a situação pela chave de acesso. Útil para notas `processando` e para conferir notas canceladas.

### Etapa F — DANFSe e envio ao cliente

1. Gerar o **DANFSe** (PDF da nota) no próprio sistema a partir do XML autorizado, com o pdfkit, seguindo o modelo oficial. Uma fonte de mercado relata que a API nacional que gerava o DANFSe foi desativada. Isso precisa ser confirmado, mas é mais um motivo para não depender dela.
2. Novo modelo de mensagem "Envio de nota fiscal" com o link ou anexo do PDF e do XML.
3. Botões na tela Notas: **Baixar PDF**, **Baixar XML da NFS-e**, **Enviar ao cliente**.

### Etapa G — Tela e configuração

1. Em Minha empresa: liberar **Ambiente** (simulação, produção restrita, produção) e retirar a trava `f.ambiente = 'simulacao'` de `PUT /api/empresa`. Exigir confirmação explícita para ativar **produção**.
2. Bloquear a emissão em produção sem **certificado válido** e com CNPJ do certificado diferente do da empresa.
3. Selo do ambiente sempre visível na tela Notas.
4. Contingência: se a Sefin estiver fora do ar, a nota fica `processando` numa **fila**, e o sistema tenta de novo sem renumerar.

## 1.5 Onde fica cada parte do código

| Arquivo | Mudança |
|---|---|
| `integracoes/ponte.py` | Novas ações `nfse.transmitir`, `nfse.consultar` e `nfse.cancelar`. Leiaute novo. Validação XSD. |
| `integracoes/requirements.txt` (novo) | `cryptography`, `lxml`, biblioteca de assinatura XML, cliente HTTP. |
| `server/fiscal.js` | Fluxo com status, fila de reenvio, uso de `abrirCertificado()`. |
| `server/cofre.js` | Sem mudança: `abrirCertificado()` já existe para isso. |
| `server/db.js` | Migração das colunas novas de `notas` e `servicos`. |
| `server/index.js` | Rotas de consulta, cancelamento real, DANFSe e reenvio. |
| `client/src/pages/Fiscal.jsx` e `Ajustes.jsx` | Status novos, ambiente, botões de PDF/XML/envio. |

## 1.6 Regras tributárias a validar com o contador

O sistema não deve "adivinhar" tributação. Estes pontos precisam de definição, por regime e por tipo de serviço:

- **ISS:** alíquota por serviço (hoje é uma só para a empresa), ISS **retido** pelo tomador, município de incidência quando o serviço é prestado em outro município.
- **Simples Nacional:** como informar a alíquota efetiva e a faixa do anexo, e o comportamento para o MEI.
- **Retenções federais** em serviços prestados a pessoas jurídicas (IRRF, PIS, COFINS e CSLL, quando aplicáveis), e o valor líquido que isso gera na cobrança.
- **IBS/CBS:** classificação de cada serviço e o tratamento no período de transição.
- **Imobiliárias:** a nota cobre a **taxa de administração** ou a intermediação, e não o aluguel. O mapa de CNAE do sistema já avisa disso.

Cada definição vira configuração no serviço ou na empresa, e **não** valor fixo no código.

## 1.7 Riscos

| Risco | Como reduzir |
|---|---|
| Leiaute e cronograma mudam por nota técnica | Validar sempre contra o XSD vigente. Manter os esquemas versionados em `integracoes/esquemas/`. |
| Nota autorizada mas não gravada (queda no meio) | Gravar `processando` **antes** de enviar e consultar pela chave ou pelo número da DPS ao reiniciar. |
| Numeração duplicada | Reservar o número dentro de uma transação. Nunca renumerar uma DPS já enviada. |
| Certificado vencido | O Radar já avisa com 60 e 30 dias. Bloquear a emissão com o certificado vencido. |
| Erro tributário | Começar na produção restrita, conferir notas de teste com o contador e liberar produção cliente a cliente. |

## 1.8 Lista de verificação

- [ ] Município confirmado no Emissor Nacional (ou decisão por provedor ou webservice municipal)
- [ ] XSD e leiaute vigentes baixados, com IBS/CBS
- [ ] DPS validada contra o XSD em todos os regimes usados
- [ ] Assinatura XMLDSig conferida
- [ ] Transmissão na **produção restrita** com sucesso e rejeição tratada
- [ ] Chave de acesso, XML e número da NFS-e gravados
- [ ] Cancelamento por evento funcionando
- [ ] DANFSe em PDF e envio ao cliente
- [ ] Regras tributárias validadas pelo contador
- [ ] Testes automatizados do montador de DPS (comparação com XMLs de referência)
- [ ] Documentação atualizada ([08-fiscal-nfse.md](../08-fiscal-nfse.md), API e banco)
- [ ] Ambiente de produção liberado com confirmação explícita

## Referências

- Portal da NFS-e — documentação técnica: <https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica>
- Manual de contribuintes, emissor público e API (v1.2): <https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/manual-contribuintes-emissor-publico-api-sistema-nacional-nfs-e-v1-2-out2025.pdf/@@download/file>
- NT 004 (novo leiaute RTC, IBS/CBS): <https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/rtc-producao-restrita-piloto/nt-004-se-cgnfse-novo-layout-rtc-v2-00-20251210.pdf>
- NT 009 (evoluções do leiaute na reforma): <https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/rtc/nt-009-se-cgnfse-v1-02.pdf>
