import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { CompassProvider } from "./store/store";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Application root was not found");
ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <CompassProvider>
      <BrowserRouter><App /></BrowserRouter>
    </CompassProvider>
  </React.StrictMode>,
);
