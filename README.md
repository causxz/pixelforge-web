# PixelForge

Conversor, compressor e redimensionador universal **100% client-side** (WebAssembly + Web Workers), sem upload para servidores externos e com suporte offline via PWA.

> **Motivação:** Criei este projeto para facilitar o trabalho no desenvolvimento de sistemas e tarefas do dia a dia — permitindo otimizar imagens, converter áudios/vídeos e transformar documentos rapidamente direto no navegador, com privacidade total e custo zero de infraestrutura.

---

## Principais Recursos

- **100% Local e Privado (Zero Upload):** todo o processamento ocorre na memória do navegador do usuário.
- **Processamento em Lote:** suporte a Drag & Drop, seletor múltiplo de arquivos, colagem via `Ctrl+V` e exportação compactada em `.zip`.
- **Controle Fino de Saída:**
  - Qualidade configurável de `1` a `100` (padrão inicial `80`).
  - Redimensionamento proporcional por **Largura Máxima** (`Original`, `1920px`, `1280px`, `800px` ou customizado) sem ampliação indesejada (*no-upscale*).
  - Perfis rápidos (*Presets*) embutidos e personalizáveis no `localStorage`.
  - Comparador visual interativo **Antes vs. Depois** com zoom (`Ajustar`, `100%`, `200%`).
- **Offline Ready (PWA):** Service Worker armazenando interface e binários `.wasm` localmente após o primeiro carregamento.

---

## Formatos Suportados

### Imagens (`@jsquash/*`, `gifenc`, `upng-js`, Canvas)
- **Entrada:** `JPG/JPEG`, `PNG`, `WebP`, `AVIF`, `SVG`, `GIF`, `BMP` (até `50 MB`).
- **Saída:** `WebP`, `AVIF`, `JPEG`, `PNG`, `GIF`, `SVG` (minificação para entradas SVG) e `PDF`.

### Áudio e Vídeo (`@ffmpeg/ffmpeg` + `@ffmpeg/core`)
- **Entrada:** `MP3`, `MP4`, `WebM`, `GIF` animado (até `250 MB`).
- **Saída:** `MP4` (`H.264` e `H.265/HEVC`), `WebM` (`VP9` + `Opus`), `MP3` (`libmp3lame`, `128–320 kbps`) e `GIF`.

### Documentos (`pdfjs-dist`, `pdf-lib`, `mammoth`, `docx`, `xlsx`)
- **Entrada e Saída:** `PDF`, `DOCX`, `XLSX`, `TXT` e renderização de páginas `PDF` para imagens (`PNG`, `JPEG`, `WebP`, `AVIF` — múltiplas páginas exportadas em `.zip`).

### Limitações da Arquitetura Client-Side
Para manter a aplicação gratuita e livre de APIs ou servidores pagos:
- Codificação **WebM AV1** não é incluída no core oficial do FFmpeg Wasm (utiliza-se **VP9**).
- Vetorização de imagens raster (`JPG/PNG` → `SVG`) não é suportada (apenas minificação e rasterização de `SVG`).
- Conversões envolvendo `DOCX`, `XLSX`, `TXT` e `PDF` operam localmente sobre texto e tabelas extraídas.

---

## Como Executar Localmente

```bash
# Instalar dependências
npm install

# Rodar servidor de desenvolvimento (com headers COOP/COEP para Wasm threads)
npm run dev

# Rodar testes unitários
npx vitest run

# Verificar tipos TypeScript
npx tsc --noEmit

# Gerar build de produção
npm run build
```

---

## Conformidade LGPD (Lei nº 13.709/2018)

- **Privacidade por Design:** nenhum arquivo, metadado ou dado pessoal é enviado para servidores externos. Todo processamento ocorre exclusivamente na memória local do navegador.
- **Sem Cookies de Rastreamento:** não há analytics invasivos, pixels ou login. Apenas preferências de conversão e presets criados pelo usuário ficam salvos localmente em `localStorage`.
- **Eliminação Imediata (Art. 18):** a janela **Privacidade (LGPD)** na aplicação permite apagar com um clique todas as preferências, presets, fila em memória e cache offline PWA.

---

## Autor

Desenvolvido por [**Cauã Vitório**](https://cauavitorio-dev.vercel.app/)
