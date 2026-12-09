# 5. Backup automático, testes e migrações

**Prioridade:** alta (fazer **antes** das integrações) · **Porte:** pequeno · **Depende de:** nada

São três itens pequenos que protegem todo o resto: os dados (backup), as regras (testes) e o banco nas atualizações (migrações).

## 5.1 Backup automático

**Hoje:** manual. É preciso desligar o servidor e copiar a pasta `dados` (veja [Instalação e operação](../03-instalacao-e-operacao.md#36-backup-e-restauração)).

**Como fazer:**

1. Usar o comando do SQLite **`VACUUM INTO '<arquivo>'`**. Ele gera uma cópia **consistente** do banco com o sistema ligado, sem precisar desligar o servidor.
2. Rodar ao **ligar o servidor** (se o último backup tiver mais de 24 h) e uma vez por dia enquanto ele estiver ligado.
3. Nome com data: `finaxvision-2026-12-09.db`, numa pasta configurável (padrão `dados/backups`, com a recomendação de apontar para um **disco externo**).
4. Copiar junto o `segredo.key`, para o certificado continuar abrindo na restauração.
5. **Retenção:** manter os últimos 7 diários, 4 semanais e 12 mensais. Apagar os mais antigos.
6. Conferir cada cópia com `PRAGMA integrity_check` antes de considerá-la válida.
7. **Radar:** aviso "Último backup há N dias" se passar de 2 dias, e aviso de falha se o destino não estiver disponível.
8. Tela em **Minha empresa → Backup**: pasta de destino, "Fazer backup agora", lista dos backups e **Restaurar** (com confirmação e cópia de segurança do banco atual antes de substituir).

Código: `server/backup.js` (novo), mais rotas `GET/POST /api/backup` e `POST /api/backup/restaurar`.

> Com o [Supabase](07-supabase-banco-oficial.md#711-backup-no-supabase), o backup diário fica a cargo da plataforma (no plano pago), mas vale manter uma **cópia própria** periódica.

## 5.2 Testes automatizados

**Hoje:** não há. A verificação foi manual e por auditoria visual.

**Como fazer:** usar o executor nativo do Node (`node:test`), sem dependência nova, com banco **em memória** (`FINAXVISION_DADOS` apontando para uma pasta temporária).

Novo script em `package.json`:

```json
"test": "node --test test/"
```

Testes prioritários:

| Área | Casos |
|---|---|
| `gerarCobrancas` | Cria uma por recorrência ativa; não duplica ao rodar de novo; respeita início, fim, cliente inativo e dia 31 em fevereiro. |
| Situação | `atrasada` só para aberta com vencimento anterior a hoje; `dias_atraso` correto. |
| Baixa e reabertura | Valor pago padrão; reabrir bloqueado com nota ativa; histórico registrado. |
| Perfil de pagador | Exemplos da tabela de [Regras de negócio](../07-regras-de-negocio.md#76-perfil-de-pagador) (A, A, C, D e "Novo"). |
| Fluxo de caixa | Entradas e saídas pela data do pagamento; projeção dos meses futuros; acumulado. |
| Despesa fixa | Pagar cria a do mês seguinte uma vez só. |
| Pix | BR Code de exemplo com **CRC conhecido**; normalização das chaves. |
| Valor por extenso | 1; 1.250,50; 2.000.000,01. |
| Mensagens | Parágrafo `{pix}` removido sem chave; link do WhatsApp com 55. |
| DPS | XML gerado comparado com um arquivo de referência (e, no futuro, validado contra o XSD). |
| API | Validações e códigos `400`/`404`/`409` das rotas principais. |

Na interface, a sugestão é **Playwright** para os fluxos críticos (registrar pagamento, gerar cobranças, emitir nota) e a auditoria de contraste automatizada.

## 5.3 Migrações versionadas

**Hoje:** as tabelas são criadas com `CREATE TABLE IF NOT EXISTS`. Uma coluna nova não chega aos bancos que já existem.

**Como fazer:** usar o `PRAGMA user_version` do SQLite como número da versão do esquema.

```js
// server/migracoes.js
const MIGRACOES = [
  // 1: colunas da NFS-e real
  (db) => {
    db.exec("ALTER TABLE notas ADD COLUMN xml_nfse TEXT");
    db.exec("ALTER TABLE notas ADD COLUMN mensagem_retorno TEXT");
  },
  // 2: integração de boletos
  (db) => {
    db.exec("ALTER TABLE cobrancas ADD COLUMN provedor TEXT");
    db.exec("ALTER TABLE cobrancas ADD COLUMN externo_id TEXT");
  },
];

export function migrar(db) {
  const atual = db.prepare('PRAGMA user_version').get().user_version;
  for (let v = atual; v < MIGRACOES.length; v++) {
    db.exec('BEGIN');
    try {
      MIGRACOES[v](db);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
}
```

Regras:
- Fazer **backup automático antes** de aplicar qualquer migração.
- Uma migração nunca é editada depois de publicada: correções viram uma migração nova.
- Toda coluna nova entra também em `CAMPOS` (`server/db.js`) e na documentação do [banco de dados](../06-banco-de-dados.md).

## 5.4 Também neste pacote

- **Registro de erros** em arquivo com rotação (`dados/logs/`), também quando o sistema é aberto pelo `npm start`.
- **Tela "Sobre"** com a versão do sistema, a versão do esquema e a data do último backup.
- **Atualização guiada**: um script `atualizar.cmd` que faz backup, roda `npm ci` e `npm run build` e religa o servidor.

## 5.5 Lista de verificação

- [ ] Backup diário com `VACUUM INTO`, retenção e verificação de integridade
- [ ] Aviso no Radar sobre backup atrasado ou com falha
- [ ] Tela de backup com restauração segura
- [ ] `npm test` com os casos da seção 5.2
- [ ] Migrações por `PRAGMA user_version`, com backup antes
- [ ] Log de erros em arquivo
- [ ] Documentação de instalação e desenvolvimento atualizada
