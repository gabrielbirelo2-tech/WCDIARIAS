import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

// Tratamento global: detalhes técnicos ficam no console (para suporte),
// o usuário nunca vê stack traces ou caminhos internos na interface.
window.addEventListener("unhandledrejection", (e) => {
  console.error("[WC Diárias] Falha assíncrona registrada.", e.reason);
  e.preventDefault();
});
window.addEventListener("error", (e) => {
  console.error("[WC Diárias] Erro registrado.", e.error || e.message);
});
