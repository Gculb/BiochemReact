import { Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage";
import CategoryPage from "./pages/CategoryPage";
import ContactPage from "./pages/ContactPage";
import AboutPage from "./pages/AboutPage";
import ResourcesPage from "./pages/ResourcesPage";
import GlossaryPage from "./pages/GlossaryPage";
import MetricsPage from "./pages/MetricsPage";
import ProteinViewer from "./components/proteinViewer";
import MoleculeViewer from "./components/MoleculeViewer";
import KineticsLab from "./components/KineticsLab";
import MutationLab from "./components/MutationLab";

const AppRouter = () => (
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/viewer" element={<MoleculeViewer />} />
    <Route path="/protein-viewer" element={<ProteinViewer />} />  
    <Route path="/lab" element={<KineticsLab />} />
    <Route path="/mutation-lab" element={<MutationLab />} />
    <Route path="/metrics" element={<MetricsPage />} />
    <Route path="/resources" element={<ResourcesPage />} />
    <Route path="/glossary" element={<GlossaryPage />} />
    <Route path="/contact" element={<ContactPage />} />
    <Route path="/about" element={<AboutPage />} />
    <Route path="/:categoryId" element={<CategoryPage />} />
    <Route path="*" element={<div style={{ padding: 40, textAlign: "center" }}>
      <h2>Page Not Found</h2>
      <p>The requested page does not exist.</p>
    </div>} />
  </Routes>
);

export default AppRouter;
