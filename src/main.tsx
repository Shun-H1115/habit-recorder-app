import React from "react";
import ReactDOM from "react-dom/client";
import { Amplify } from "aws-amplify";
import type { ResourcesConfig } from "aws-amplify";
import App from "./App";
import "./styles.css";
const config = import.meta.glob("../amplify_outputs.json", {
  eager: true,
  import: "default",
});
export const cloudEnabled = Boolean(config["../amplify_outputs.json"]);
if (cloudEnabled)
  Amplify.configure(config["../amplify_outputs.json"] as ResourcesConfig);
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .catch(() => console.warn("オフライン時の案内を有効にできませんでした。"));
}
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App cloud={cloudEnabled} />
  </React.StrictMode>,
);
