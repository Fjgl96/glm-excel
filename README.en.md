# Yupana for Excel

*Formerly «Asistente GLM».*

**A free, open source AI assistant inside Excel that works with the model you choose.** It reads your workbook, writes formulas, reviews financial models and analyzes files, step by step and in plain view. Your API key and your files stay on your PC.

[Versión en español](README.md) · [Full guide (Spanish)](docs/guia.md) · [Changelog (Spanish)](CHANGELOG.md) · [Yupana for PowerPoint](https://github.com/Fjgl96/glm-ppt) · [Yupana for Word](https://github.com/Fjgl96/glm-word)

The panel, the prompts and the guides are in Spanish, and the assistant answers in the language you write in.

<!-- Once recorded, remove this comment and keep the line below:
![The assistant builds a cash flow model in Excel](docs/img/demo.gif)
-->

## Why it exists

AI assistants for Excel usually come with a subscription and a fixed model. This one doesn't: you install it on your PC and connect it to the provider you already use or can afford. The goal is to give any analyst, student or small business access to the same help, with their own model and their own infrastructure.

## What it does

- **Works live, one step at a time.** It shows every action in the workbook, stops if one fails and checks the result before finishing. You can stop it at any time and undo what it did.
- **Builds financial models** from tested recipes: discounted cash flow, three integrated financial statements, and real estate projects with NPV and IRR.
- **Reviews other people's models** like a senior reviewer. It writes a backlog into the workbook with the cell that proves each finding, and an independent verifier checks every fix.
- **Analyzes files and photos.** Attach an Excel, CSV, PDF or Word file, or paste a screenshot, and it analyzes it with Python on your PC before bringing the result into the workbook.
- **Knows Excel as a platform**: column widths in characters versus points, formulas in English, codes with leading zeros, dates and API limits.
- **Knows Peru**: IGV (VAT), income tax, gratificaciones, CTS and EsSalud.
- **Sends figures to PowerPoint** with [Yupana for PowerPoint](https://github.com/Fjgl96/glm-ppt), and works across several open workbooks.

## Which models it works with

Any OpenAI-compatible provider that supports tool calling. You choose it in the `.env` file.

| Provider | `LLM_BASE_URL` | Example `LLM_MODEL` |
|---|---|---|
| Z.ai (GLM), default | `https://api.z.ai/api/paas/v4` | `glm-5.4` |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-flash` |
| OpenRouter | `https://openrouter.ai/api/v1` | `deepseek/deepseek-v4.1-flash-1214` |
| Ollama on your PC | `http://localhost:11434/v1` | `qwen2.5:14b` |

Small local models may struggle with tool calling. With GLM, use the general pay-as-you-go API, not the GLM Coding Plan: [Z.ai's policy](https://docs.z.ai/devpack/usage-policy) doesn't allow it here.

## Installation

It runs on Windows with Microsoft 365 Excel. Python 3 with pandas (Anaconda includes it) is optional and is used to analyze files.

1. **Download and run the installer**: **Code > Download ZIP** on this page, unzip it and open **Instalar-Yupana.cmd**. It checks Node.js (and offers to install it), installs the localhost certificate, creates a "Yupana para Excel" desktop shortcut and opens Excel.
2. **Connect your model**: the first time, the panel asks for your provider and API key, with a button to test the connection. The key stays on your PC, in `.env`. To change it later, use the **Modelo** button in the panel.

From then on, open Yupana from the desktop shortcut: the panel is under **Home > Yupana > Abrir Yupana**.

Detailed steps, updating and troubleshooting are in the [full guide](docs/guia.md#instalación-windows-con-excel-de-microsoft-365) (Spanish).

## Measured, not assumed

Every change to the agent's behavior is measured against a bank of test cases before it reaches `main`. If a change sounds better but measures worse, it doesn't go in.

Results for v0.13.0 with GLM-5.4, full bank with three runs per case (December 12, 2026):

| Category | What it measures | Passed |
|---|---|---|
| Build | Cash flows, integrated statements, margins and scenarios | 35 of 36 |
| Fix | Repairing broken formulas, checks and assumptions | 21 of 21 |
| Review | Finding errors in a model without changing it | 21 of 21 |
| Peru | Correct IGV, CTS and gratificación calculations | 18 of 18 |
| Excel | Widths, codes, dates and formulas Excel accepts | 42 of 42 |
| Across workbooks | Moving data between open workbooks | 15 of 15 |
| Judgment | Asking when data is missing, flagging data that doesn't add up, never deleting without permission | 59 of 60 |

211 of 213 in total. The run reports are in [`docs/pruebas`](docs/pruebas/2026-12-12-escenarios.md), and how to run the bank with your own model is in the [guide](docs/guia.md#banco-de-escenarios-con-el-modelo-real).

## Privacy and security

- **Your key never leaves your PC.** It lives in `.env` and only the local server uses it, forwarding calls to your provider. Other web pages can't use that server.
- **Neither do your files.** They stay in the `trabajo/` folder. The model receives what Python prints and a preview. Photos you attach are sent to your provider.
- **Risky changes ask for confirmation** by default: overwriting cells, code that deletes, and any write to another workbook.
- **Python is not a sandbox**: it runs with your permissions, in a working folder, without your key in its environment.

## Contributing

Ideas and fixes are welcome. Before opening a PR, `npm test` must pass, and a prompt change needs a before and after measurement with the bank. [`AGENTS.md`](AGENTS.md) explains the architecture and the rules, and also works for coding agents such as Claude Code or OpenCode.

[MIT](LICENSE) license.
