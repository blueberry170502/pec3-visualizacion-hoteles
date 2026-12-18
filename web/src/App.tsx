import { DataProvider } from "./data/store";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Context, Anomaly, Lead, Commitment, Model, Risk, Timing } from "./sections/Chapters";
import { Conclusion } from "./sections/Conclusion";

export default function App() {
  return (
    <DataProvider>
      <a className="skip" href="#contexto">Saltar al contenido</a>
      <Header />
      <main>
        <Hero />
        <Context />
        <Anomaly />
        <Lead />
        <Commitment />
        <Model />
        <Risk />
        <Timing />
        <Conclusion />
      </main>
      <footer className="footer">
        <p>PEC 3 · Visualización de Datos · UOC. Visualización narrativa construida con React, TypeScript y D3.</p>
      </footer>
    </DataProvider>
  );
}
