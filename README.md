# DigitalTwinShipv2

## JSX Preview App

A minimal React app so you can drop in a single JSX file and view it in the browser.

### Quick start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the dev server**
   ```bash
   npm run dev
   ```

3. **Open** the URL shown (usually http://localhost:5173) in your browser.

### Using your own JSX

- **Replace** the contents of `src/Demo.jsx` with your component.
- Export a **default** React component (function or class). That component is what gets rendered.
- Save the file; the browser will hot-reload.

Example `src/Demo.jsx`:

```jsx
export default function Demo() {
  return <h1>Hello from my component</h1>
}
```

You can also **swap the file**: put your component in `src/Demo.jsx` (or rename your file to `Demo.jsx` and replace the existing one). The app always renders whatever is the default export of `src/Demo.jsx`.