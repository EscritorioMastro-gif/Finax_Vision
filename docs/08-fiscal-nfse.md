# 8. Notas fiscais de serviço (NFS-e)

> **Estado atual: simulação.** O Finax Vision numera a nota, calcula o ISS e monta o **XML da DPS** no leiaute da NFS-e padrão nacional, mas **não assina nem transmite** nada à Sefin Nacional. As notas geradas **não têm valor fiscal**. O XML leva o comentário `<!-- SIMULACAO: documento sem valor fiscal, nao assinado e nao transmitido a Sefin Nacional. -->`.

## 8.1 Conceitos

| Termo | Significado |
|---|---|
| **NFS-e nacional** | Modelo único de nota de serviço mantido pela Receita Federal e pelos municípios conveniados. |
| **DPS** | *Declaração de Prestação de Serviço*: o XML que o prestador envia. A Sefin Nacional valida e devolve a NFS-e. |
| **Sefin Nacional** | Ambiente que recebe a DPS e gera a NFS-e. |
| **cTribNac** | Código de Tributação Nacional: 6 dígitos = item (2) + subitem (2) da lista da LC 116/2003 + desdobro nacional (2). |
| **Tomador** | Cliente que contratou o serviço. |
| **Competência** | Data de referência da prestação. |

## 8.2 Configuração

Em **Minha empresa**:

| Campo | Onde fica | Uso |
|---|---|---|
| CNPJ | `empresa.cnpj` | Obrigatório (14 dígitos). Prestador na DPS e parte do `Id`. |
| Código IBGE do município | `empresa.cod_municipio` | Obrigatório (7 dígitos). Município emissor e local da prestação. |
| Inscrição municipal | `empresa.inscricao_municipal` | Opcional. Vai em `prest/IM`. |
| Regime tributário | `empresa.regime` | Define o bloco `regTrib` e a forma de informar os tributos. |
| Telefone e e-mail | `empresa.telefone`, `empresa.email` | Opcionais na DPS. |
| Série | `fiscal.serie` | Padrão `1`. |
| Próximo número | `fiscal.proximo_numero` | Avança sozinho. Mínimo 1. |
| Alíquota de ISS | `fiscal.aliquota_iss` | 0 a 5%. Padrão 2%. |
| Emissão automática | `fiscal.emissao_automatica` | Emite ao registrar o pagamento de cobranças marcadas com "emitir NFS-e". |
| Ambiente | `fiscal.ambiente` | Sempre `simulacao` nesta versão: o servidor força esse valor. |

## 8.3 Código de tributação

O sistema traz uma tabela com **64 códigos** de tributação nacional dos serviços mais comuns (`server/tabelas-fiscais.js`) e um mapa de **56 CNAEs** para os códigos sugeridos.

**Sugestão por CNAE** (`sugestoesPorCnae`), mostrada em Minha empresa:

| Origem | Como |
|---|---|
| `correspondencia` | O CNAE está no mapa: os códigos vêm do mais provável para o menos. |
| `aproximada` | O CNAE não está no mapa: procura até 3 códigos cuja descrição contém palavras (com mais de 4 letras) da descrição do CNAE. |
| `sem` | Nada encontrado. |

Alguns CNAEs trazem uma **observação**. Por exemplo, compra e venda ou aluguel de **imóveis próprios** não é serviço da LC 116 e não gera NFS-e. Nesse caso, a nota da imobiliária cobre a taxa de administração ou a intermediação.

> A correspondência CNAE → código é uma **sugestão**, não uma regra legal. Alguns subitens têm mais de um desdobro na lista oficial. Confira o código no Emissor Nacional antes de transmitir notas reais.

**De onde vem o código de cada nota:**
- **Nota avulsa:** escolhido no formulário (ou trazido do serviço da tabela).
- **Nota de cobrança** (automática ou em lote): o código do **serviço da cobrança**. Sem ele, o do **serviço da recorrência**. Sem ele, `fiscal.ctribnac_padrao`, se configurado pela API.

**Serviços sugeridos por segmento** (botão "Carregar tabela"):

| Segmento | Serviços (preço sugerido · código) |
|---|---|
| Contabilidade | Honorários contábeis mensais (R$ 890/mês · 171901), Abertura de empresa (1.200 · 171901), Alteração contratual (650 · 171901), Declaração de IRPF (280 · 171901), Folha de pagamento (45/func. · 171901), BPO financeiro (1.500/mês · 170201), Consultoria tributária (350/hora · 170101), Certidões e regularizações (180 · 171901) |
| Imobiliária | Taxa de administração de locação (250/mês · 171201), Intermediação de locação (2.500 · 100501), Corretagem de venda (18.000 · 100501), Avaliação de imóvel (600 · 280101), Vistoria de imóvel (250 · 170901), Elaboração de contrato (350 · 170201), Administração de condomínio (1.800/mês · 171201) |
| Advocacia | Assessoria jurídica mensal (2.500/mês · 171401), Consulta jurídica (400/hora · 171401), Elaboração de contrato (1.200 · 171401), Parecer jurídico (1.800 · 171401), Acompanhamento processual (600/mês · 171401), Audiência ou diligência (500 · 171401), Honorários de êxito (% · 171401) |
| Outros | Mensalidade de serviço (400/mês · 170101), Consultoria (250/hora · 170101), Serviço avulso (300 · 170101) |

Preços e códigos são ponto de partida: ajuste na Tabela de serviços.

## 8.4 Formas de emitir

| Forma | Gatilho | `origem` |
|---|---|---|
| **Automática** | Registrar o pagamento de cobrança com "emitir NFS-e", com a emissão automática ligada (ou o interruptor "Emitir a NFS-e deste pagamento agora" marcado). | `automatica` |
| **Em lote** | Botão "Emitir todas" em Notas fiscais: todas as cobranças **pagas**, com `emitir_nfse = 1` e **sem nota**. | `lote` |
| **Avulsa** | "Emitir nota avulsa": para cliente cadastrado ou tomador digitado. | `manual` |

## 8.5 Passo a passo da emissão (`emitirNotas`)

1. Confere o **CNPJ** (14 dígitos) e o **código IBGE** (7 dígitos) da empresa.
2. Confere que o ambiente é `simulacao`. Outro valor devolve `501`.
3. Para cada nota do pedido:
   - exige o **nome do tomador**, **valor > 0** e **cTribNac com 6 dígitos**;
   - alíquota = a da nota ou `fiscal.aliquota_iss`;
   - **ISS = valor × alíquota ÷ 100**, arredondado em centavos;
   - número = `proximo_numero`, `proximo_numero + 1`, ...;
   - competência = data do pagamento (cobrança) ou hoje (avulsa).
4. Se **qualquer** nota do lote falha na validação, **nenhuma** é gerada. A mensagem diz qual tomador está com problema.
5. Envia empresa, configuração fiscal e notas ao Python (`nfse.dps`), que devolve o `Id` e o XML de cada DPS.
6. Grava as notas (`status = simulada`, `ambiente = simulacao`), liga cada cobrança à sua nota e registra no histórico do cliente.
7. Atualiza `fiscal.proximo_numero`.

Se o Python falhar, nada é gravado e a numeração não avança.

## 8.6 O XML da DPS

Gerado por `integracoes/ponte.py` (`_dps`), namespace `http://www.sped.fazenda.gov.br/nfse`, versão `1.00`.

**Identificador:**

```
Id = "DPS" + município (7) + tipo de inscrição "2" (CNPJ) + CNPJ (14) + série (5) + número (15)
```

**Estrutura:**

```xml
<DPS xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.00">
  <infDPS Id="DPS35503082...">
    <tpAmb>2</tpAmb>                        <!-- 1 = produção; 2 = homologação (usado na simulação) -->
    <dhEmi>2026-12-09T10:15:00-03:00</dhEmi>
    <verAplic>FinaxVision-0.1</verAplic>
    <serie>1</serie>
    <nDPS>31</nDPS>
    <dCompet>2026-12-09</dCompet>
    <tpEmit>1</tpEmit>                      <!-- 1 = prestador -->
    <cLocEmi>3550308</cLocEmi>
    <prest>
      <CNPJ>...</CNPJ> <IM>...</IM> <fone>...</fone> <email>...</email>
      <regTrib>
        <opSimpNac>3</opSimpNac>            <!-- 1 = não optante; 2 = MEI; 3 = ME/EPP -->
        <regApTribSN>1</regApTribSN>        <!-- só no Simples Nacional -->
        <regEspTrib>0</regEspTrib>
      </regTrib>
    </prest>
    <toma>
      <CNPJ>...</CNPJ> ou <CPF>...</CPF>
      <xNome>...</xNome>
      <end>                                 <!-- só com município, CEP e logradouro do cliente -->
        <endNac><cMun>...</cMun><CEP>...</CEP></endNac>
        <xLgr>...</xLgr><nro>...</nro><xBairro>...</xBairro>
      </end>
      <fone>...</fone> <email>...</email>
    </toma>
    <serv>
      <locPrest><cLocPrestacao>3550308</cLocPrestacao></locPrest>
      <cServ><cTribNac>171901</cTribNac><xDescServ>...</xDescServ></cServ>
    </serv>
    <valores>
      <vServPrest><vServ>890.00</vServ></vServPrest>
      <trib>
        <tribMun>
          <tribISSQN>1</tribISSQN>          <!-- operação tributável -->
          <tpRetISSQN>1</tpRetISSQN>        <!-- ISS não retido -->
          <pAliq>2.00</pAliq>               <!-- só fora do Simples/MEI -->
        </tribMun>
        <totTrib>
          <pTotTribSN>...</pTotTribSN>      <!-- Simples/MEI: aliquota_simples ou a alíquota da nota -->
          <!-- ou, nos demais regimes: <indTotTrib>0</indTotTrib> -->
        </totTrib>
      </trib>
    </valores>
  </infDPS>
</DPS>
```

Regras de preenchimento:
- **Tomador:** documento com 14 dígitos vai como `CNPJ` e com 11 como `CPF`. Outro tamanho fica sem documento.
- **Endereço do tomador:** só entra se o cliente tiver código IBGE, CEP e endereço. Sem número vai `S/N`, e sem bairro vai `Centro`.
- **Local da prestação:** sempre o município da empresa.
- **Regime:** `mei` → `opSimpNac 2`; `simples` → `opSimpNac 3` + `regApTribSN 1`; demais → `opSimpNac 1`.

## 8.7 Cancelamento

"Cancelar nota" marca a nota como `cancelada`, solta a cobrança (`nota_id = NULL`) e registra no histórico. A cobrança volta para "aguardando emissão" se continuar paga e marcada para emitir. Na simulação, nada é comunicado a órgão algum.

## 8.8 Certificado digital A1

Necessário para a transmissão real (próxima fase). Já é possível:
- **importar** o `.pfx`/`.p12` com a senha. O Python lê titular, CNPJ/CPF (padrão ICP-Brasil `NOME:DOCUMENTO`), emissor, número de série e validade, e exige a chave privada;
- receber um **aviso** se o CNPJ do certificado for diferente do da empresa;
- acompanhar o **vencimento**: `ok` (mais de 60 dias), `atencao` (até 60), `critico` (até 30) e `vencido`. A situação aparece no cartão do menu, em Minha empresa e no Radar.

O arquivo e a senha ficam **cifrados** (veja [Segurança](10-seguranca-e-privacidade.md#103-certificado-digital)).

## 8.9 O que falta para emitir de verdade

A estrutura já está preparada: `abrirCertificado()` em `server/cofre.js` devolve o `.pfx` e a senha só em memória, e `ponte.py` está pronto para receber uma ação `nfse.transmitir`. Os passos restantes:

1. **Assinar** o `infDPS` com o certificado A1 (assinatura XML digital).
2. **Transmitir** a DPS assinada à API da Sefin Nacional, com autenticação pelo certificado, primeiro no ambiente de **produção restrita** (homologação).
3. **Guardar o retorno:** chave de acesso (coluna `notas.chave`, já existente), XML da NFS-e autorizada e situação.
4. **Tratar rejeições** com mensagens claras e permitir corrigir e reenviar.
5. **Cancelar de verdade** por evento de cancelamento.
6. **DANFSe** (representação em PDF da nota) para enviar ao cliente.
7. Liberar a escolha de ambiente em Minha empresa e retirar a trava de `simulacao` no servidor.
8. Validar com o contador as regras de tributação do regime da empresa (retenções, alíquotas, Simples Nacional).

Veja [Histórico e próximos passos](14-historico-e-proximos-passos.md).
