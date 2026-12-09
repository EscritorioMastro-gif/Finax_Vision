# O que falta fazer no Finax Vision

Esta pasta reúne **tudo o que ainda não está pronto** no sistema e explica, para cada item, o que precisa ser feito, como fazer e em que ordem. Inclui também o plano para usar o **Supabase como banco de dados oficial**.

> A versão atual é a **0.1.0**: funciona no dia a dia em um computador, com notas fiscais em simulação, Pix estático e baixa manual. O que ela já faz está descrito na [documentação principal](../README.md).

## Quadro geral

| # | Item | Situação hoje | Prioridade | Porte | Depende de |
|---|---|---|---|---|---|
| 1 | [NFS-e com emissão real](01-nfse-emissao-real.md) | Só simulação, leiaute sem IBS/CBS | **Alta** | Grande | Certificado A1, confirmar o município emissor |
| 2 | [Boletos registrados](02-boletos.md) | Boleto é só um rótulo de forma de pagamento | **Alta** | Médio | Escolher banco ou gateway |
| 3 | [Pix dinâmico e conciliação](03-pix-dinamico-e-conciliacao.md) | Pix estático, baixa manual | **Alta** | Médio | Escolher banco ou gateway (o mesmo do boleto) |
| 4 | [Login, usuários e acesso em rede](04-login-usuarios-e-rede.md) | Sem login, um computador só | Média | Médio | Decidir entre servidor local e Supabase |
| 5 | [Backup, testes e migrações](05-backup-testes-e-migracoes.md) | Backup manual, sem testes, sem versão do esquema | **Alta** | Pequeno | — |
| 6 | [Outras melhorias](06-outras-melhorias.md) | Juros e multa, exportação, repasse, anexos, lembretes automáticos... | Média/Baixa | Variado | Itens 2 a 4, conforme o caso |
| 7 | [Supabase como banco oficial](07-supabase-banco-oficial.md) | SQLite local | Decisão estratégica | Grande | Item 5 (testes) antes da migração |

**Porte:** Pequeno = alguns dias · Médio = 1 a 3 semanas · Grande = 1 mês ou mais (uma pessoa, contando testes).

## Ordem sugerida

```
 1º  Backup automático + testes das regras + migrações versionadas      (item 5)
      │   protege os dados e dá segurança para mexer no resto
      ▼
 2º  Decidir: continua local (SQLite) ou vai para o Supabase?           (item 7)
      │   a resposta muda como serão feitos o login, os webhooks e o backup
      ▼
 3º  Escolher UM banco ou gateway para boleto + Pix                     (itens 2 e 3)
      │   boleto híbrido (código de barras + QR Pix) com baixa automática
      ▼
 4º  NFS-e real: leiaute novo (IBS/CBS) + assinatura + Sefin Nacional   (item 1)
      │   começa na produção restrita (homologação), com o contador junto
      ▼
 5º  Login e usuários (junto com o Supabase, se a decisão foi essa)     (item 4)
      ▼
 6º  Melhorias: juros e multa, exportação, repasse, anexos...           (item 6)
```

Por que essa ordem:
- **Backup e testes primeiro.** Todas as integrações mexem em dinheiro e em documentos fiscais. Sem testes, um erro numa regra passa despercebido. Sem backup, um erro pode custar os dados.
- **A decisão do Supabase vem cedo.** Boletos e Pix com baixa automática dependem de o banco ou gateway **avisar o sistema** (webhook), e isso exige um endereço acessível pela internet. O servidor de hoje só escuta no próprio computador. Com o Supabase, esse endereço vem pronto (Edge Function). Sem ele, a alternativa é o sistema **consultar** o banco de tempos em tempos.
- **Um só provedor para boleto e Pix.** Um cadastro, uma credencial, um webhook e uma conciliação.
- **A NFS-e real depende de terceiros.** O município precisa usar o Emissor Nacional, o leiaute mudou com a reforma tributária e cada regime tem detalhes. Por isso exige mais tempo de validação.

## Decisões que precisam do dono do escritório

| Decisão | Opções | Onde está explicado |
|---|---|---|
| Onde ficam os dados | No computador (SQLite, como hoje) ou na nuvem (Supabase) | [07 Supabase](07-supabase-banco-oficial.md#71-vale-a-pena-quando-usar) |
| Quem emite boletos e Pix | O banco onde o escritório já tem conta PJ, ou um gateway de pagamentos | [02 Boletos](02-boletos.md#22-caminhos-possíveis) |
| Município da NFS-e | Confirmar se o município do escritório emite pelo **Emissor Nacional** ou por sistema próprio | [01 NFS-e](01-nfse-emissao-real.md#12-antes-de-começar-confirmar-o-município) |
| Regras tributárias | Regime, retenções e alíquotas a validar com o contador responsável | [01 NFS-e](01-nfse-emissao-real.md#16-regras-tributárias-a-validar-com-o-contador) |
| Quem acessa | Quantas pessoas, com quais permissões, de onde (escritório, casa, celular) | [04 Login](04-login-usuarios-e-rede.md) |

## Como usar esta pasta

- Cada arquivo termina com uma **lista de verificação** do que precisa estar pronto para o item ser considerado entregue.
- Ao concluir um item, atualize a documentação principal (manual, API, banco de dados) e marque o item como concluído no quadro acima.
- Prazos legais e leiautes fiscais mudam com frequência. As referências oficiais estão citadas em cada arquivo e devem ser conferidas na data da implementação.
