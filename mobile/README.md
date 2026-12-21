# ZenSpace para iOS (Expo + EAS Build + EAS Submit)

App nativo do iPhone/iPad que abre o ZenSpace (`https://zen.narrowconnect.com.br`) em uma WebView.
Tudo o que muda no site aparece no app sem precisar publicar uma nova versão na App Store.
O build roda na nuvem da Expo: **não precisa de Mac**.

## O que você precisa

- Conta na Expo (grátis): https://expo.dev/signup
- **Apple Developer Program** (US$ 99/ano): https://developer.apple.com/programs/
- Node 20+ no computador

## 1. Primeira vez (uma vez só)

```bash
cd mobile
npm install
npm run eas:login     # entra na sua conta Expo
npm run eas:init      # cria o projeto no expo.dev e grava o projectId no app.json
```

Faça commit do `app.json` depois do `eas:init` (ele ganha `extra.eas.projectId` e `owner`).

## 2. Gerar o app (EAS Build)

```bash
npm run build:ios
```

Na primeira vez o EAS pergunta pelo seu Apple ID e cria sozinho o certificado de distribuição, o
provisioning profile e o Bundle ID `br.com.narrowconnect.zenspace` (responda **Yes** para tudo).
As credenciais ficam guardadas no EAS; os próximos builds não perguntam mais nada.
O número do build sobe sozinho (`autoIncrement`).

Ao final você recebe um link para o `.ipa` no painel do expo.dev.

## 3. Enviar para a App Store (EAS Submit)

```bash
npm run submit:ios    # envia o último build para o App Store Connect / TestFlight
```

Na primeira vez o EAS cria o app no App Store Connect e uma API Key da App Store Connect.
Depois de uns 10–30 minutos de processamento, o build aparece no **TestFlight**.

Atalho para fazer build + envio de uma vez:

```bash
npm run release:ios
```

Depois do primeiro envio, copie o **Apple ID** do app (App Store Connect → App → Informações do app,
um número como `6740000000`) para o `eas.json`:

```json
"submit": { "production": { "ios": { "ascAppId": "6740000000" } } }
```

Isso é obrigatório para enviar pelo GitHub Actions (modo não interativo).

## 4. Publicar na App Store

No App Store Connect: preencha descrição, capturas de tela (iPhone 6,9" e iPad 13"), política de
privacidade (URL), classificação etária e *App Privacy* (o app coleta e-mail/nome só se a pessoa
entrar com o Google). Selecione o build e envie para revisão.

## Testar no iPhone antes de enviar

```bash
npm run build:ios:preview
```

Gera um build *ad hoc* instalável por link/QR code. O EAS pede para registrar o aparelho
(`npx eas-cli device:create`) antes do build.

## Builds pelo GitHub (opcional)

O workflow `.github/workflows/ios-eas.yml` faz o build (e o envio) pela aba **Actions**.
Precisa do secret `EXPO_TOKEN` (expo.dev → Account settings → Access tokens), do `ascAppId` no
`eas.json` e de pelo menos um build feito pelo computador antes (para as credenciais da Apple
já estarem salvas no EAS).

## Como o app funciona

| Recurso | No app |
| --- | --- |
| Pomodoro, sons, notas, tarefas, letras | iguais ao site |
| Sons ambientes com a tela bloqueada | sim (`UIBackgroundModes: audio`) |
| Login com Google | o Google bloqueia login dentro de WebView, então o app abre o login no navegador seguro do iOS (`/api/auth/app/start`) e volta com a sessão (`zenspace://auth` → `/api/auth/app/finish`). Nenhuma configuração nova no Google Cloud. |
| Spotify | login dentro do app (o redirect continua sendo o domínio do site). Tocar *no próprio aparelho* não funciona no iOS (limitação do Spotify, igual ao Safari); controlar o app do Spotify via Spotify Connect funciona. |
| Links externos | abrem no Safari |
| Sem internet | tela "Sem conexão" com botão de tentar de novo |

Para apontar o app para outro endereço (ex.: um deploy de teste), mude `extra.zenUrl` no `app.json`.

### Atenção à revisão da Apple

A diretriz 4.2 da Apple pode recusar apps que sejam "só um site embrulhado". Ajuda a passar:
login nativo, áudio em segundo plano e uso offline/sincronização já existem; deixe claro na
descrição e nas notas para o revisor que é um app de produtividade completo (Pomodoro, sons, tarefas,
notas). Se a Apple recusar, os próximos passos naturais são notificações locais do Pomodoro e
widgets nativos.
