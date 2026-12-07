# Documento de Visão e Especificação de Requisitos (DVER) — PixelForge Web

---

## Controle do Documento

| Campo | Informação |
| --- | --- |
| **Projeto / Sistema** | **PixelForge Web** (Conversor e Compressor de Imagens Client-Side) |
| **Versão do Documento** | `1.1` |
| **Data de Criação** | `07/12/2026` |
| **Autor / Responsável** | Equipe de Produto & Engenharia |
| **Status** | `Aprovado para Desenvolvimento` |
| **Ambiente Alvo** | `Web (Single-Page Application Client-Side via WebAssembly + Web Workers)` |

### Histórico de Revisões

| Versão | Data | Autor | Descrição da Alteração |
| --- | --- | --- | --- |
| `0.1` | `07/12/2026` | Equipe de Engenharia | Definição da arquitetura client-side custo zero (Wasm) |
| `1.0` | `07/12/2026` | Equipe de Engenharia | Versão consolidada para início da codificação do MVP |
| `1.1` | `07/12/2026` | Equipe de Engenharia | Detalhamento de controle de qualidade (padrão 80) e largura máxima de redimensionamento |

---

## 1. Definição Inicial do Projeto

### 1.1 Visão Geral

| Definição | Resposta |
| --- | --- |
| **Nome do sistema** | **PixelForge Web** |
| **Objetivo** | Permitir a conversão, compressão e redimensionamento de imagens em lote (AVIF, WebP, JPEG, PNG e outros) diretamente no navegador do usuário, sem envio de arquivos a servidores externos. |
| **Público-alvo** | Desenvolvedores web, designers, criadores de conteúdo, equipes de e-commerce e usuários comuns que precisam otimizar imagens com rapidez e privacidade. |
| **Ambiente** | Web (SPA estática hospedada gratuitamente em Cloudflare Pages, Vercel ou GitHub Pages, compatível com navegadores desktop e mobile modernos). |
| **Abrangência** | Uso público e irrestrito via navegador, sem necessidade de cadastro ou autenticação. |
| **Justificativa** | Ferramentas online tradicionais exigem upload de arquivos (gerando custos de servidor, latência de rede, limites rígidos de tamanho/quantidade e riscos de privacidade). O processamento local via WebAssembly reduz custos de infraestrutura de computação a zero e mantém os arquivos localmente no dispositivo do usuário. |

### 1.2 Escopo do Projeto (MVP vs. Evoluções Futuras)

#### Dentro do Escopo (Versão Inicial / MVP)
- Upload local via Drag & Drop, seletor de arquivos ou colagem da área de transferência (`Ctrl+V`) com processamento em lote.
- Conversão e compressão entre formatos modernos e legados (**Entrada:** PNG, JPG/JPEG, WebP, AVIF, GIF estático, BMP; **Saída:** AVIF, WebP, JPEG, PNG).
- **Controle de Qualidade de Compressão:** Slider e campo numérico de `1` a `100` com **valor padrão inicial definido em `80`**, aplicável globalmente ao lote ou individualmente por imagem.
- **Redimensionamento por Largura Máxima (`Max Width`):** Campo numérico em pixels (com atalhos rápidos como `Original`, `1920px`, `1280px`, `800px`) mantendo a proporção original (`aspect ratio`) e impedindo ampliação indesejada (*upscaling*) de imagens menores por padrão.
- Comparação visual interativa ("Antes vs. Depois" com slider dividido) e exibição em tempo real do tamanho original, tamanho final, dimensões finais e percentual de economia.
- Download individual da imagem otimizada ou download em lote compactado em arquivo `.zip`.
- Suporte offline via PWA (Service Worker cacheando os binários `.wasm`).

#### Fora do Escopo (Previsto para Versões Futuras)
- Suporte a vídeos animados (MP4/WebM) ou GIFs animados multipágina.
- Edição avançada de imagem (filtros de cor, remoção de fundo com IA, recorte livre complexo).
- Sincronização em nuvem (Google Drive / Dropbox) ou contas de usuário.
- CLI / API REST paga para integração via terminal.

---

## 2. Levantamento de Requisitos e Regras de Negócio

### 2.1 Requisitos Funcionais (RF)

| ID | Módulo | Descrição do Requisito | Prioridade | Critério de Aceite |
| --- | --- | --- | --- | --- |
| `RF001` | `Ingestão` | Permitir adicionar uma ou múltiplas imagens por arrastar-e-soltar (Drag & Drop), seletor de arquivos ou atalho `Ctrl+V`. | `Alta` | Arquivos válidos são listados na fila imediatamente com miniatura, nome, resolução original e tamanho em KB/MB. |
| `RF002` | `Formato de Saída` | Permitir selecionar o formato de destino (`AVIF`, `WebP`, `JPEG`, `PNG`) de forma global para todo o lote ou individualmente por item. | `Alta` | Alterar o formato dispara o reprocessamento automático da(s) imagem(ns) afetada(s) sem travar a interface. |
| `RF003` | `Qualidade de Compressão` | Disponibilizar controle deslizante (range slider) e input numérico sincronizado para definir a qualidade da compressão entre `1` e `100`, inicializando obrigatoriamente com o **valor padrão `80`**. | `Alta` | Ao abrir o sistema, o controle exibe `80`; ao alterar o valor (ex.: para `65` ou `90`), a imagem é reprocessada com a nova qualidade e reflete o novo tamanho em bytes. |
| `RF004` | `Redimensionamento (Largura Máxima)` | Permitir definir uma **largura máxima em pixels (`maxWidth`)** opcional (ex.: `1920`, `1280`, `800` ou valor customizado), recalculando a altura automaticamente para preservar a proporção original. | `Alta` | Se uma imagem de `4000x3000` for convertida com largura máxima `1920`, a saída terá exatamente `1920x1440`. Se uma imagem menor (`800x600`) for enviada, mantém `800x600` sem esticar. |
| `RF005` | `Processamento Paralelo` | Executar decodificação, redimensionamento e codificação em threads paralelas utilizando Web Workers e codecs WebAssembly (`@jsquash/*`). | `Alta` | A UI permanece responsiva durante a conversão simultânea de um lote de 20 imagens. |
| `RF006` | `Inspeção Visual` | Exibir pré-visualização comparativa (slider Antes/Depois com zoom) e métricas de economia (% reduzida, bytes economizados e dimensões finais). | `Média` | Usuário arrasta o divisor sobre a imagem e visualiza claramente diferenças de nitidez/artefatos entre o original e o comprimido. |
| `RF007` | `Exportação` | Permitir baixar cada arquivo individualmente ou gerar um arquivo `.zip` contendo todas as imagens convertidas do lote. | `Alta` | Download inicia instantaneamente via `Blob URL` sem requisições de rede externas. |
| `RF008` | `Presets` | Disponibilizar perfis rápidos de otimização (ex.: *Padrão Equilibrado [Q:80]*, *Web Hero [1920px, Q:80]*, *Blog/Thumb [800px, Q:75]*, *Arquivo Mínimo [Q:60]*). | `Baixa` | Selecionar um preset preenche automaticamente formato, qualidade e largura máxima recomendados. |

### 2.2 Requisitos Não Funcionais (RNF)

| ID | Categoria | Descrição do Requisito | Como Validar |
| --- | --- | --- | --- |
| `RNF001` | `Arquitetura / Custo` | Todo o processamento de imagem deve ocorrer localmente no cliente (browser), sem envio de bytes de imagem para servidores externos. | Monitorar aba *Network* do DevTools durante upload e conversão; confirmar ausência de requisições de upload de mídia. |
| `RNF002` | `Compatibilidade` | Funcionar nas versões atuais dos principais navegadores com suporte a WebAssembly, Web Workers e OffscreenCanvas (Chrome, Edge, Firefox, Safari 16.4+). | Testes funcionais nos navegadores desktop e mobile alvo. |
| `RNF003` | `Desempenho` | Limitar o pool de Web Workers simultâneos ao número de núcleos lógicos do dispositivo (`navigator.hardwareConcurrency`, máx. 4–6) para evitar esgotamento de RAM. | Processar lote de 30 fotos de 12MP e verificar estabilidade de memória no Gerenciador de Tarefas do navegador. |
| `RNF004` | `Usabilidade` | Interface responsiva adaptada para desktop e dispositivos móveis, com feedback claro de progresso por item e progresso geral do lote, além de botão rápido para restaurar padrões (`Qualidade: 80`, `Largura Máxima: Original`). | Teste em viewports mobile (375px) e desktop (1440px). |
| `RNF005` | `Disponibilidade Offline` | Operar offline após o primeiro carregamento por meio de Service Worker (PWA) armazenando os assets estáticos e módulos `.wasm`. | Ativar modo *Offline* no DevTools após o primeiro acesso e executar uma conversão completa. |
| `RNF006` | `Gestão de Memória` | Liberar explicitamente `ObjectURLs` (`URL.revokeObjectURL`) e buffers ao remover itens, reprocessar parâmetros ou limpar a fila. | Adicionar, alterar qualidade/largura diversas vezes e remover 50 imagens seguidas verificando estabilidade no profiler de memória. |

### 2.3 Regras de Negócio (RN)

| ID | Módulo | Regra de Negócio | Impacto / Exceção |
| --- | --- | --- | --- |
| `RN001` | `Ingestão` | Rejeitar arquivos que não possuam assinatura MIME/magic bytes de imagem suportada ou que excedam o limite seguro de memória do navegador (ex.: > 50 MB por arquivo individual). | Exibir alerta não bloqueante no item rejeitado sem interromper os demais arquivos válidos do lote. |
| `RN002` | `Qualidade Padrão` | Toda nova sessão inicia com `qualidade = 80`. O valor deve ser validado entre `1` (mínimo) e `100` (máximo). Para saída `PNG`, o parâmetro `quality` controla a quantização de paleta (perda controlada via OxiPNG/libimagequant); se `quality === 100`, aplicar compressão PNG *lossless* pura. | Garante equilíbrio entre fidelidade visual e redução de tamanho logo no primeiro uso, inclusive em PNGs. |
| `RN003` | `Redimensionamento` | O redimensionamento por `largura_maxima` (`maxWidth`) deve sempre manter a proporção original (`altura_final = Math.round(altura_original * (largura_maxima / largura_original))`). Por padrão, imagens cuja `largura_original <= largura_maxima` **não** sofrem ampliação (*no-upscale*). | Evita distorção de imagem e impede aumento artificial de peso em imagens já pequenas. |
| `RN004` | `Otimização` | Quando o arquivo comprimido resultar em tamanho maior que o arquivo original no mesmo formato, sinalizar ao usuário com badge de alerta (`+X%`). | Permitir o download mesmo assim, mas oferecer botão rápido para reduzir a qualidade ou manter o original. |
| `RN005` | `Nomenclatura` | Preservar o nome base do arquivo original, substituindo apenas a extensão pelo formato de destino (ex.: `banner.png` → `banner.webp`). Em caso de nomes duplicados no lote `.zip`, adicionar sufixo incremental (`banner (1).webp`). | Evita sobrescrita silenciosa de arquivos dentro do pacote `.zip`. |
| `RN006` | `Transparência` | Ao converter imagens com canal alfa (PNG/WebP/AVIF transparente) para `JPEG` (que não suporta transparência), preencher o fundo transparente com branco (`#FFFFFF`) por padrão ou cor selecionada pelo usuário. | Evita que áreas transparentes fiquem pretas na conversão para JPEG. |

---

## 3. Usuários, Perfis e Permissões (RBAC)

> Como a aplicação opera **client-side sem backend, banco de dados ou autenticação**, não há hierarquia administrativa multiusuário. Todos os visitantes operam localmente em sua própria sessão isolada.

### 3.1 Perfis de Acesso

| Perfil | Descrição / Responsabilidade |
| --- | --- |
| `Usuário Visitante (Local)` | Acesso completo a todas as ferramentas de ingestão, ajuste de qualidade/redimensionamento, inspeção visual e exportação localmente no próprio dispositivo. |

### 3.2 Matriz de Permissões por Módulo / Tela

| Módulo / Tela | Visualizar | Processar / Configurar | Exportar | Remover da Fila | Observações |
| --- | --- | --- | --- | --- | --- |
| `Workspace Principal` | `Sim` | `Sim` | `Sim` | `Sim` | Dados residem exclusivamente na RAM local |
| `Comparador Visual` | `Sim` | `Sim` | `Sim` | `—` | Disponível para qualquer item concluído na fila |
| `Configurações / Presets` | `Sim` | `Sim` | `—` | `Sim` | Preferências salvas em `localStorage` |

### 3.3 Diretrizes Diretas de Controle de Acesso

1. **Quais telas cada perfil poderá acessar?** Todos os usuários acessam a SPA única (`/`) e o modal de comparação visual.
2. **Quem poderá cadastrar e editar informações?** O próprio usuário local altera configurações (qualidade, largura máxima, formato) e presets salvos apenas em seu `localStorage`.
3. **Quem poderá excluir ou inativar registros?** O próprio usuário remove imagens da fila de memória a qualquer momento (ou ao fechar/recarregar a aba).
4. **Quem poderá visualizar informações restritas?** Nenhuma informação ou arquivo sai do dispositivo do usuário; não existe telemetria de conteúdo.

---

## 4. Mapeamento de Processos e Exceções

### 4.1 Fluxo Principal — Conversão, Redimensionamento e Compressão em Lote

1. Usuário acessa a aplicação web (que inicializa com `Formato = WebP`, `Qualidade = 80` e `Largura Máxima = Original/null`) e solta ou seleciona um lote de imagens na dropzone.
2. A thread principal valida os arquivos, extrai dimensões originais, cria miniaturas leves e enfileira as tarefas no gerenciador de fila (`QueueManager`).
3. O `QueueManager` distribui cada imagem para um **Web Worker** disponível do pool junto com os parâmetros `{ formato, qualidade, larguraMaxima, semAmpliacao }`.
4. Dentro do Web Worker, o decoder Wasm lê os pixels (`ImageData`).
5. Caso `larguraMaxima` esteja definida e `larguraOriginal > larguraMaxima`, o Worker executa o redimensionamento proporcional via `@jsquash/resize` (Lanczos3).
6. O Worker aciona o encoder Wasm alvo (AVIF, WebP, MozJPEG ou OxiPNG) aplicando o nível de `qualidade` configurado (padrão `80`).
7. O Web Worker retorna o `ArrayBuffer` comprimido, as dimensões finais e as métricas para a thread principal, que gera a `Blob URL` e atualiza o status do card para `Concluído`.
8. Usuário inspeciona o resultado no comparador Antes/Depois (opcional) e baixa os arquivos individualmente ou em um único `.zip`.

```mermaid
flowchart TD
    A["Início: Usuário seleciona/solta imagens"] --> B{"Arquivo válido e <= 50MB?"}
    B -- "Não" --> C["Exibir erro no item e ignorar"]
    B -- "Sim" --> D["Adicionar à fila com config atual (Padrão: Q=80, Resize=Off)"]
    D --> E["Alocar Web Worker livre do Pool"]
    E --> F["Decodificar para ImageData (Wasm)"]
    F --> G{"Largura Máxima definida e Largura Original > Máxima?"}
    G -- "Sim" --> H["Redimensionar proporcionalmente (Lanczos3)"]
    G -- "Não" --> I["Manter dimensões originais"]
    H --> J["Codificar no formato alvo com Qualidade configurada (Padrão 80)"]
    I --> J
    J --> K{"Codificação bem-sucedida?"}
    K -- "Não" --> L["Marcar item com erro e liberar Worker"]
    K -- "Sim" --> M["Gerar Blob URL, dimensões finais e % de economia"]
    M --> N["Fim: Liberar download individual ou ZIP"]
```

### 4.2 Fluxos Alternativos e Tratamento de Exceções

| Cenário / Exceção | Gatilho | Comportamento Esperado do Sistema | Registro / Auditoria |
| --- | --- | --- | --- |
| `Arquivo corrompido ou formato inválido` | Usuário solta um `.pdf` renomeado para `.jpg` ou imagem truncada | Decoder falha no Worker; item recebe badge `Erro ao ler imagem`, Worker é reciclado e o restante do lote continua normalmente. | Log no console local (`console.warn`) e feedback visual no card. |
| `Valor inválido nos inputs de Qualidade ou Largura` | Usuário digita `0`, `150`, número negativo ou texto vazio no input numérico | Sanitizar entrada no `onBlur`/`onChange`: restringir qualidade ao intervalo `[1, 100]` (voltando para `80` se vazio) e tratar largura vazia/`<= 0` como "Tamanho Original" (`null`). | Validação imediata na UI. |
| `Alteração de Qualidade ou Largura Máxima durante processamento` | Usuário arrasta o slider de qualidade de `80` para `65` ou altera largura máxima para `1280px` com itens na fila | Aplicar *debounce* curto (~250ms), descartar resultados obsoletos, revogar `Blob URLs` antigas e reprocessar automaticamente os itens afetados. | Atualização imediata do estado da fila. |
| `Estouro de memória (OOM) em imagem gigante` | Usuário envia imagem com dimensões extremas (ex.: 16000x16000 px) | Validar dimensões máximas antes de alocar buffer descomprimido; exibir aviso amigável sugerindo definir uma largura máxima. | Alerta visual no card do item. |

---

## 5. Modelagem de Dados (Estado Local e Persistência no Navegador)

> Por ser uma arquitetura **custo zero e client-side**, não há banco de dados SQL remoto. A persistência leve (presets personalizados e últimas configurações) utiliza **`localStorage`**, enquanto a fila de imagens reside em memória RAM (`State Store`).

### 5.1 Diagrama de Estruturas de Dados Locais

```mermaid
erDiagram
    CONFIGURACAO_GLOBAL ||--o{ PRESETS_USUARIO : "utiliza"
    FILA_PROCESSAMENTO ||--|{ ITEM_IMAGEM : "contem"
    ITEM_IMAGEM ||--o| RESULTADO_OTIMIZADO : "gera"

    CONFIGURACAO_GLOBAL {
        string formato_saida
        int qualidade
        int esforco
        int largura_maxima
        boolean nao_ampliar_menores
        string cor_fundo_jpeg
    }

    PRESETS_USUARIO {
        string id PK
        string nome
        string formato_saida
        int qualidade
        int largura_maxima
    }

    ITEM_IMAGEM {
        string id PK
        string nome_original
        string mime_original
        int tamanho_original_bytes
        int largura_original
        int altura_original
        int qualidade_override
        int largura_maxima_override
        string status
        string url_preview_original
    }

    RESULTADO_OTIMIZADO {
        string item_id FK
        string formato_final
        int tamanho_final_bytes
        int largura_final
        int altura_final
        float economia_percentual
        int tempo_ms
        string url_blob_saida
    }
```

### 5.2 Dicionário de Estruturas (TypeScript / Storage Local)

#### Estrutura: `CONFIGURACAO_GLOBAL` (Estado Global & `localStorage`)

* **Finalidade:** Armazenar os parâmetros padrão aplicados a todas as imagens da fila (com possibilidade de sobrescrita individual por item).

| Campo | Tipo | Obrigatório | Padrão | Descrição |
| --- | --- | --- | --- | --- |
| `formato_saida` | `'avif' | 'webp' | 'jpeg' | 'png'` | `SIM` | `'webp'` | Formato de destino selecionado |
| `qualidade` | `number (1–100)` | `SIM` | `80` | Nível de qualidade da compressão (padrão inicial `80`) |
| `esforco` | `number (1–9)` | `SIM` | `4` | Esforço computacional de codificação (equilíbrio velocidade vs. tamanho) |
| `largura_maxima` | `number | null` | `NÃO` | `null` | Largura máxima em pixels para resize proporcional (`null` = manter original) |
| `nao_ampliar_menores` | `boolean` | `SIM` | `true` | Impede que imagens com largura menor que `largura_maxima` sejam esticadas |
| `cor_fundo_jpeg` | `string (HEX)` | `SIM` | `'#FFFFFF'` | Cor aplicada ao fundo transparente ao exportar para JPEG |

#### Estrutura: `ITEM_IMAGEM` (Estado em Memória - Store)

* **Finalidade:** Controlar o ciclo de vida, arquivos binários, dimensões e métricas de cada imagem carregada na sessão atual.

| Campo | Tipo | Obrigatório | Chave | Padrão | Descrição |
| --- | --- | --- | --- | --- | --- |
| `id` | `string (UUID)` | `SIM` | `PK` | `crypto.randomUUID()` | Identificador único do item na fila |
| `file` | `File` | `SIM` | `—` | `—` | Referência ao arquivo binário original selecionado pelo usuário |
| `nome_original` | `string` | `SIM` | `—` | `—` | Nome original do arquivo com extensão |
| `tamanho_original_bytes` | `number` | `SIM` | `—` | `0` | Tamanho original em bytes |
| `largura_original` | `number` | `SIM` | `—` | `0` | Largura nativa da imagem em pixels |
| `altura_original` | `number` | `SIM` | `—` | `0` | Altura nativa da imagem em pixels |
| `status` | `enum` | `SIM` | `IDX` | `'queued'` | Estado atual: `'queued' | 'processing' | 'done' | 'error'` |
| `url_preview_original` | `string` | `SIM` | `—` | `—` | `ObjectURL` temporária para renderização na UI |
| `resultado` | `ResultadoOtimizado | null` | `NÃO` | `—` | `null` | Dados, dimensões finais e `Blob URL` do arquivo gerado |

### 5.3 Políticas de Ciclo de Vida e Armazenamento Local

* **Armazenamento Persistente (`localStorage`):** Apenas configurações de preferência do usuário e presets customizados (máximo < 50 KB), com botão "Restaurar Padrões" que retorna `qualidade = 80` e `largura_maxima = null`.
* **Armazenamento Volátil (RAM / `Blob`):** Arquivos de imagem nunca são gravados em disco persistente sem solicitação explícita de download do usuário; toda memória alocada via `URL.createObjectURL` é revogada ao reprocessar, remover o item ou no evento `beforeunload`.

---

## 6. Definição de Tecnologias, Arquitetura e Segurança

### 6.1 Stack Tecnológica

| Camada | Tecnologia Escolhida | Justificativa da Escolha |
| --- | --- | --- |
| **Front-end / UI** | **React 19 + TypeScript + Vite + Tailwind CSS** | Build estático rápido, tipagem estrita para manipulação de buffers e UI responsiva. |
| **Codecs e Resize (Wasm)** | **`@jsquash/avif`, `@jsquash/webp`, `@jsquash/jpeg`, `@jsquash/png`, `@jsquash/resize**` | Portes oficiais em WebAssembly dos codecs de referência (libavif, libwebp, MozJPEG, OxiPNG) e algoritmo Lanczos3 para redimensionamento de alta nitidez. |
| **Paralelismo** | **Web Workers nativos + Comlink** | Executa decodificação, resize e codificação pesada fora da main thread com comunicação tipada via RPC. |
| **Compactação em Lote** | **`fflate`** | Biblioteca JavaScript de compressão ZIP leve (~8 KB) e rápida, com suporte a streaming sem travar a memória. |
| **Hospedagem (Custo Zero)** | **Cloudflare Pages ou GitHub Pages** | CDN global gratuita para arquivos estáticos e suporte fácil a headers HTTP. |
| **Versionamento** | **Git e GitHub** | Controle de versão, CI/CD automático para deploy estático. |

### 6.2 Estrutura de Pastas Sugerida

```text
pixelforge-web/
├── public/
│   ├── manifest.json
│   └── sw.js                  # Service Worker para suporte offline (PWA)
├── src/
│   ├── components/
│   │   ├── Dropzone.tsx       # Área de upload Drag & Drop + Ctrl+V
│   │   ├── SettingsPanel.tsx  # Controles de formato, qualidade (padrão 80) e largura máxima
│   │   ├── ImageCard.tsx      # Card individual com dimensões, status e economia
│   │   └── CompareModal.tsx   # Slider interativo Antes vs. Depois
│   ├── workers/
│   │   ├── pool.ts            # Gerenciador de fila e pool de Web Workers
│   │   └── codec.worker.ts    # Worker que carrega Wasm, redimensiona e codifica
│   ├── utils/
│   │   ├── zipExporter.ts     # Empacotamento em lote com fflate
│   │   └── fileHelpers.ts     # Validação de MIME, cálculo de proporção e formatação de bytes
│   ├── store/
│   │   └── useQueueStore.ts   # Gerenciamento de estado global (Zustand) com qualidade=80
│   ├── App.tsx
│   └── main.tsx
├── docs/
│   └── DVER.md
├── index.html
├── package.json
└── vite.config.ts             # Configuração de headers COOP/COEP para Wasm threads
```

### 6.3 Diretrizes de Segurança e Privacidade

* **Privacidade por Design:** Como não há servidor de upload, o sistema é naturalmente aderente à LGPD/GDPR no que tange ao tráfego de mídia — nenhuma imagem do usuário trafega pela rede.
* **Isolamento de Origem (`Cross-Origin Isolation`):** Configurar headers `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Embedder-Policy: require-corp` na hospedagem estática para habilitar `SharedArrayBuffer` e multithreading nativo no encoder AVIF Wasm.
* **Content Security Policy (CSP):** Restringir `connect-src` apenas à própria origem (`'self'`) para impedir que scripts de terceiros exfiltrem dados da página.

---

## 7. Prototipação e Inventário de Telas

### 7.1 Inventário de Telas

| ID | Tela / Modal | Perfis com Acesso | Objetivo | Componentes Principais |
| --- | --- | --- | --- | --- |
| `T01` | `Workspace Principal (Home)` | `Todos` | Receber imagens, ajustar formato, qualidade (`80` padrão) e largura máxima, e acompanhar a fila | Header minimalista, Dropzone central, Painel lateral/superior de controles (Seletor de Formato, Slider + Input Qualidade `[80]`, Input Largura Máxima em px + chips rápidos `Original / 1920 / 1280 / 800`), Lista/Grid de resultados, Botão "Baixar Tudo (.ZIP)" |
| `T02` | `Modal Comparador Visual` | `Todos` | Inspecionar qualidade visual lado a lado antes de baixar | Canvas com slider divisório arrastável, controles de zoom (100%, 200%), comparativo de dimensões (`Original px` vs `Final px`) e tamanho em bytes |
| `T03` | `Modal Sobre / Privacidade` | `Todos` | Explicar o funcionamento local e formatos suportados | Resumo técnico da arquitetura WebAssembly e atalhos de teclado |

### 7.2 Links de Protótipos e Wireframes

* **Protótipo Visual (Figma):** `A ser criado na Etapa 03 antes da codificação`
* **Observações de Navegação:** Interface de página única sem recarregamentos; suporte completo a atalhos (`Ctrl+V` para colar imagem, `Esc` para fechar comparador, setas para alternar entre imagens no modal).

### 7.3 Padrão de Mensagens ao Usuário

| Tipo | Quando Usar | Exemplo de Texto |
| --- | --- | --- |
| **Sucesso** | Lote concluído com economia positiva | `"12 imagens otimizadas (Qualidade 80)! Economia total de 68% (14,2 MB reduzidos)."` |
| **Erro de Validação** | Arquivo não suportado ou acima de 50 MB | `"O arquivo 'relatorio.pdf' não é uma imagem suportada e foi ignorado."` |
| **Aviso de Tamanho** | Arquivo convertido ficou maior que o original | `"O arquivo gerado ficou 12% maior que o original. Tente reduzir a qualidade abaixo de 80 ou definir uma largura máxima."` |
| **Processamento** | Fila em execução | `"Processando 4 de 15 imagens localmente..."` |

---

## 8. Planejamento do Desenvolvimento, Testes e Implantação

### 8.1 Etapas de Desenvolvimento

| Etapa | Fase | Entregável Principal | Critério de Conclusão |
| --- | --- | --- | --- |
| `01` | Levantamento de requisitos | DVER revisado e aprovado (`v1.1`) | Todos os RFs, RNFs e RNs validados |
| `02` | Setup e integração Wasm | Projeto Vite + React + TypeScript com `@jsquash/*` (codecs + resize) rodando em Web Worker | Uma imagem PNG redimensionada e convertida para AVIF e WebP com qualidade 80 no browser |
| `03` | Prototipação | Wireframes das telas `T01` e `T02` | Fluxo de drag-and-drop, controles de qualidade/largura e comparador validados |
| `04` | Pool de Workers e Fila | Gerenciador de fila paralela (`QueueManager`) com controle de concorrência | Lote de 20 imagens processado sem travar a UI |
| `05` | Interface e Comparador | Dropzone, slider de qualidade (padrão `80`), input de largura máxima (`maxWidth`), presets e modal Antes/Depois | Todos os RFs de prioridade Alta e Média funcionando |
| `06` | Exportação ZIP e PWA | Download em lote com `fflate` e cache offline via Service Worker | Download do `.zip` válido e funcionamento offline testado |
| `07` | Testes Cross-Browser | Roteiro de testes executado | Validação no Chrome, Firefox, Edge e Safari (iOS/macOS) |
| `08` | Implantação (Custo Zero) | Deploy automatizado na Cloudflare Pages / GitHub Pages | Aplicação acessível via HTTPS com headers COOP/COEP ativos |

### 8.2 Estratégia de Testes

* **Testes de Qualidade e Redimensionamento:** Verificar se a aplicação inicializa exatamente com `qualidade = 80` e `largura_maxima = null`; validar cálculo proporcional da altura ao definir largura máxima (ex.: `1920px`) e confirmar que imagens menores não são ampliadas.
* **Testes de Compatibilidade de Codecs:** Testar conversão cruzada entre todas as combinações de entrada (`PNG`, `JPG`, `WebP`, `AVIF`) e saída (`AVIF`, `WebP`, `JPEG`, `PNG`), incluindo imagens com transparência (canal alfa).
* **Testes de Estresse e Memória:** Submeter lotes grandes (30+ arquivos) e imagens de alta resolução (4K/8K) monitorando consumo de RAM e limpeza de `ObjectURLs`.
* **Testes Offline e Privacidade:** Validar operação com rede desconectada e inspecionar tráfego de rede garantindo ausência de envio de arquivos.

### 8.3 Plano de Implantação e Manutenção

* **Implantação:** Pipeline CI/CD via GitHub Actions publicando os arquivos estáticos (`dist/`) na **Cloudflare Pages** (tier gratuito) com arquivo `_headers` configurado para `COOP/COEP`.
* **Backup:** Código-fonte e documentação versionados integralmente no repositório Git; não há banco de dados para backup.
* **Manutenção:** Atualização periódica dos pacotes `@jsquash/*` para incorporar melhorias de velocidade e compressão dos encoders Wasm.

---

## 9. Checklist de Planejamento do Projeto

* [x] Definir objetivo e problema que o sistema resolve
* [x] Identificar público-alvo e usuários
* [x] Definir escopo e funcionalidades (MVP vs. Futuro)
* [x] Documentar requisitos funcionais (incluindo qualidade padrão 80 e largura máxima resize)
* [x] Documentar requisitos não funcionais
* [x] Definir perfis e permissões (adaptado para modelo local)
* [x] Mapear processos e fluxos (com diagrama Mermaid)
* [x] Definir regras de negócio
* [x] Modelar estruturas de dados locais (substituindo banco SQL remoto)
* [x] Definir tecnologias e arquitetura client-side (Wasm + Web Workers)
* [ ] Criar protótipo das telas
* [x] Planejar segurança e privacidade
* [x] Definir estratégia de testes
* [x] Planejar implantação custo zero e manutenção
