# IFSC Lookup

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-5FA04E?style=flat-square&logo=node.js&logoColor=white)

Find Indian bank branch details from an 11-character IFSC code.

**Live demo:** https://anujsaxenadev.github.io/IFSC/

![IFSC Lookup](docs/screenshot.png)

## Features

- Validates the IFSC code as you type and looks it up when it is complete.
- Shows bank, branch, address, MICR and SWIFT details.
- Copies the IFSC code and keeps recent searches.
- The static site calls the public [Razorpay IFSC API](https://ifsc.razorpay.com/) directly.

## Run the web app locally

Needs Node.js 22.12 or newer.

```bash
npm install
npm run build:web
npm run serve:web    # http://127.0.0.1:4173/IFSC/
```

## Run the services locally

```bash
npm install
npm run build
npm run start:validation   # 4102
npm run start:lookup       # 4101
npm run start:gateway      # 4100
```

## Commands

| Command         | Description                          |
| --------------- | ------------------------------------ |
| `npm run test`  | Run all tests.                       |
| `npm run lint`  | Lint the code.                       |
| `npm run check` | Build, lint, format check, and test. |
