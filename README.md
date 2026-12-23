# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## EPOS integration

This app can now sync sales from an external EPOS API and automatically deduct stock in Firestore.

- Configure `EPOS API URL` and optional `EPOS API token` in the app `Settings` page.
- Use the `Sync EPOS Sales` button in the `Manager Summary` page to fetch sales from your EPOS endpoint and apply stock deductions.
- Your EPOS service should expose a `GET /sales` endpoint that returns a JSON array of sale items, for example:
  ```json
  [
    { "productName": "Milk", "quantity": 2 },
    { "productName": "Coke", "quantity": 1 }
  ]
  ```

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
