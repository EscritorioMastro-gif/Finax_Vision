# 11. Interface e design

## 11.1 Princípios

O tema visual se chama **"Clareza & Foco"**: minimalista, de alta produtividade, com o azul reservado para ação e as cores de status reservadas para estado.

1. **Um número principal por tela.** O Painel abre com "Recebido em \<mês\>" em destaque. O resto apoia.
2. **Ação perto do dado.** "Receber", "Pix" e "Mensagem" ficam na própria linha da cobrança.
3. **Sem cor sozinha.** Situação sempre tem texto ("Em atraso", "Paga") e ícone, não só a cor.
4. **Linguagem do escritório.** "Contas a receber", "Recorrências" e "Quem pagou", e não "AR", "MRR" ou "Status".
5. **Erro que explica o que fazer.** Toda mensagem do servidor diz o motivo e o próximo passo.

## 11.2 Paleta

### Base

| Papel | Claro | Escuro | Token |
|---|---|---|---|
| Fundo da página | `#FAFAFA` | `#0F0F11` | `--fundo` |
| Superfície (cartões) | `#FFFFFF` | `#18181B` | `--superficie` |
| Superfície 2 / 3 | `#F8FAFC` / `#F1F5F9` | `#1F1F23` / `#27272A` | `--superficie-2`, `--superficie-3` |
| Texto principal (grafite) | `#18181B` | `#FAFAFA` | `--tinta` |
| Texto secundário | `#475569` | `#B4BCC8` | `--tinta-2` |
| Texto auxiliar | `#64748B` | `#949EAC` | `--tinta-3` |
| Bordas | `#E2E8F0` | `#27272A` | `--borda` |
| Borda forte | `#CBD5E1` | `#3F3F46` | `--borda-forte` |
| Borda de campo (3:1) | `#78849A` | `#7A7A85` | `--borda-campo` |
| **Ação (azul royal)** | `#2563EB` | `#60A5FA` | `--marca` |
| Ação ao passar o mouse | `#1D4ED8` | `#93C5FD` | `--marca-forte` |
| Texto sobre ação | `#FFFFFF` | `#0A0A0B` | `--marca-tinta` |
| Fundo de destaque | `#EFF6FF` | `#172036` | `--marca-suave` |
| Menu lateral | `#18181B` | `#09090B` | `--lateral` |
| Anel de foco | `#2563EB` | `#60A5FA` | `--foco` |

### Status (reservadas: nunca usadas como cor de série)

| Estado | Texto (claro) | Fundo (claro) | Texto (escuro) | Fundo (escuro) |
|---|---|---|---|---|
| OK / pago | `#006C10` | `#E2F4E4` | `#53C556` | `#12301A` |
| Alerta | `#7D5200` | `#FFF0C7` | `#FBB315` | `#33280A` |
| Crítico / atraso | `#B42323` | `#FCE3E3` | `#F28080` | `#3A1616` |
| Informação | `#1B5FB4` | `#E2EEFC` | `#7DB4F5` | `#132842` |

### Gráficos e agenda

| Uso | Claro | Escuro |
|---|---|---|
| Série 1 (entradas) | `#257DE0` | `#338CED` |
| Série 2 (saídas) | `#F47230` | `#E76624` |
| Série 3 | `#00B894` | `#00A888` |
| Reunião · Tarefa · Prazo · Visita · Ligação | `#257DE0` · `#00B894` · `#F47230` · `#6A4CE2` · `#F2A600` | `#338CED` · `#00A888` · `#E76624` · `#9887EF` · `#D28E05` |

O tema escuro tem **passos próprios**, validados contra a superfície escura. Ele não é uma inversão automática do claro.

## 11.3 Tipografia

| Uso | Fonte |
|---|---|
| Texto | **Inter Variable** |
| Títulos e números grandes | **Plus Jakarta Sans Variable** |
| Código (XML, Pix) | `ui-monospace`, Cascadia Mono, Consolas |

As fontes vêm dos pacotes `@fontsource-variable/*` e são **empacotadas no build**, sem depender de internet.

Escala: `12 · 13 · 14 · 16 · 20 · 24 · 28 · 56 px` (`--t-xs` até `--t-heroi`). Números de dinheiro usam algarismos tabulares, para alinhar nas tabelas.

## 11.4 Espaço, forma e movimento

| Token | Valores |
|---|---|
| Espaçamento (grade de 8 px) | `--e1` 4 · `--e2` 8 · `--e3` 12 · `--e4` 16 · `--e5` 24 · `--e6` 32 · `--e7` 40 · `--e8` 48 · `--e9` 64 |
| Raios | `--raio-p` 8 · `--raio-m` 12 · `--raio-g` 16 · `--raio-gg` 24 · `--pilula` 999 |
| Altura de controle | 40 px (32 px pequeno). **44 px** em telas de toque ou com até 900 px de largura. |
| Animação | 150 ms (rápida) e 220 ms (média), curva `cubic-bezier(0.2, 0, 0, 1)` |
| Largura máxima do conteúdo | 1344 px |

Com **"reduzir movimento"** ligado no sistema operacional, as animações são praticamente desligadas.

## 11.5 Logo

Um **olho geométrico com um gráfico subindo dentro da íris**, que remete a "visão do financeiro", num quadrado arredondado com degradê.

| Elemento | Especificação |
|---|---|
| Base | Quadrado 32 × 32, raio 8 |
| Degradê (diagonal) | `#22D3EE` (0%) → `#2563EB` (45%) → `#4338CA` (100%) |
| Cantos de foco | 4 cantoneiras brancas, traço 1,6, opacidade 70% (ideia de "enquadrar") |
| Lente | `M6 16 Q16 5 26 16 Q16 27 6 16 Z`, branca, traço 2 |
| Íris | Círculo branco, raio 4,6, no centro |
| Gráfico | `M13.6 17.6 l1.6-1.6 1.2 1 2.2-2.4`, `#1D4ED8`, traço 1,4 |

**Versão simplificada** (favicon e ícone de 16 e 24 px): sem os cantos de foco, com lente `M4.5 16 Q16 3.5 27.5 16 Q16 28.5 4.5 16 Z`, íris de raio 5,2 e gráfico `M13.2 18.2 l1.9-1.9 1.4 1.2 2.6-2.8`.

Onde aparece:
- menu lateral, em `App.jsx`, ao lado de "Finax **Vision**" e do nome da empresa;
- ícone da aba, como SVG embutido em `client/index.html`;
- ícone do `Finax Vision.exe`, em `executavel/icone.ico`, gerado por `executavel/gerar-icone.ps1` nos tamanhos 16, 24, 32, 48, 64, 128 e 256 px.

## 11.6 Estrutura das telas

```
┌──────────┬──────────────────────────────────────────────┐
│  Logo    │  [Buscar cliente, tela ou ação  Ctrl K]  ☾   │  barra do topo
│          ├──────────────────────────────────────────────┤
│ Painel   │  (faixa de demonstração, se ativa)           │
│ Clientes │                                              │
│ Agenda   │  Título da tela            [ações da tela]   │  Cabecalho
│ FINANC.  │  ┌────────┐┌────────┐┌────────┐┌────────┐    │  Kpis
│  ...     │  └────────┘└────────┘└────────┘└────────┘    │
│ FISCAL   │  ┌──────────────────────────────────────┐    │
│  ...     │  │ Cartão: tabela / gráfico / lista      │    │
│ AJUSTES  │  └──────────────────────────────────────┘    │
│ [Cert.]  │                                              │
└──────────┴──────────────────────────────────────────────┘
```

No **celular**: o menu lateral vira gaveta, uma **barra inferior** mostra Painel, Receber, Agenda, Clientes e Menu, e as tabelas viram cartões. Os pontos de quebra principais são 1180, 900, 720, 640 e 480 px.

## 11.7 Componentes (`client/src/ui.jsx`)

| Componente | Uso |
|---|---|
| `Icone` | Ícones SVG próprios (grade 24 × 24, traço 1,8, cor do texto). |
| `Botao`, `BotaoIcone` | Variantes `primario`, `fantasma`, `perigo` e `fantasma perigo`, além do tamanho pequeno. `carregando` troca o ícone por um giro sem perder o foco. `BotaoIcone` exige `titulo`, que vira o rótulo acessível. |
| `Selo`, `SeloSituacao` | Etiquetas de estado com tom (ok, alerta, crítico, info, neutro). |
| `Cabecalho` | Título da tela (`h1`), descrição e ações. |
| `Cartao`, `Kpi` | Blocos de conteúdo e indicadores (rótulo, valor e detalhe). |
| `Vazio`, `Estado`, `Carregando` | Estado vazio com orientação, erro com "tentar de novo" e esqueleto de carregamento. |
| `Fichas` | Filtros em forma de pílula, com contagem. |
| `NavMes` | Navegação por mês (← mês →). Clicar no nome volta ao mês atual. |
| `BarraProgresso` | Barra do topo, ativa enquanto há requisições em andamento. |
| `Modal`, `Gaveta` | Janela central e painel lateral. Prendem o foco, fecham com Esc e devolvem o foco ao elemento de origem. |
| `Campo`, `EntradaMoeda`, `Interruptor` | Campos com rótulo, dica e erro. Moeda em R$ e interruptor liga/desliga. |
| `Formulario`, `ModalForm`, `validarCampos` | Formulário declarativo (lista de campos com tipo, coluna e validação) dentro de um modal. Leva o foco ao primeiro campo com erro. |
| `ProvedorUI` / `useUI` | `avisar(texto, tom, { acao })` para avisos temporários (com botão **Desfazer**) e `confirmar({ titulo, texto, perigo })` para confirmações. |
| `useRota`, `ir` | Rota atual (hash) e navegação. |
| `useDados`, `useAcao` | Busca de dados com recarga, e execução de ação com aviso. |

Gráficos em `client/src/charts.jsx`:

| Gráfico | Uso |
|---|---|
| `GraficoFluxo` | Barras de entradas e saídas por mês. O valor previsto aparece empilhado sobre o realizado, num tom diferente, e o detalhe do mês surge ao passar o mouse. |
| `GraficoLinha` | Resultado acumulado. |
| `BarrasH` | Barras horizontais ("para onde o dinheiro foi"). |
| `Medidor` | Barra segmentada (recebido, em aberto, em atraso) em Contas a receber. |

## 11.8 Acessibilidade

O alvo é **WCAG 2.1 AA**.

- **Contraste:** texto com pelo menos 4,5:1 e bordas de campos e componentes com pelo menos 3:1, nos dois temas. Uma auditoria cobriu as 12 telas, nos temas claro e escuro, em computador e celular, e terminou sem falhas. A exceção são botões desabilitados, que a norma dispensa.
- **Teclado:**
  - todas as ações funcionam por teclado;
  - o foco fica visível (contorno de 2 px na cor `--foco`);
  - o link **"Pular para o conteúdo"** é o primeiro item;
  - a busca **Ctrl + K** é um `combobox` com navegação por setas.
- **Janelas:**
  - o foco fica preso dentro da janela aberta;
  - **Esc** fecha uma de cada vez;
  - o foco volta ao botão que abriu a janela.
- **Leitores de tela:**
  - avisos em região `aria-live`;
  - erros de campo com `role="alert"`;
  - botões só com ícone têm rótulo;
  - gráficos têm descrição;
  - tabelas têm cabeçalhos.
- **Toque:** alvos de pelo menos **44 × 44 px** em telas de toque.
- **Movimento:** a preferência "reduzir movimento" é respeitada.
- **Cor:** estados sempre têm texto e ícone junto da cor.

## 11.9 Tema claro e escuro

- O botão de **lua/sol** na barra do topo alterna o tema.
- A escolha fica em `localStorage` na chave `finaxvision-tema`. As chaves antigas `visiofin-tema` e `prumo-tema` ainda são lidas.
- Um script em `client/index.html` aplica o tema **antes** do React carregar, para não piscar.
- Sem escolha salva, o sistema abre no tema **claro**.
