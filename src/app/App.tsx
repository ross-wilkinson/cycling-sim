import { HashRouter, Route, Routes } from 'react-router-dom';
import { Footer } from '../components/layout/Footer';
import { NavBar } from '../components/layout/NavBar';
import { CourseProvider } from '../context/courseContext';
import { RiderOneProvider } from '../context/riderOneContext';
import { RiderTwoProvider } from '../context/riderTwoContext';
import { AboutPage } from '../pages/AboutPage';
import { MethodologyPage } from '../pages/MethodologyPage';
import { SimulatorPage } from '../pages/SimulatorPage';
import { TourModePage } from '../pages/TourModePage';

// HashRouter, not BrowserRouter: this deploys to a GitHub Pages project
// page. BrowserRouter there needs the classic 404.html-copies-index.html
// workaround so a hard refresh on a deep link doesn't 404 on GitHub's
// static server. HashRouter's #-fragment never reaches the server at all,
// so deep links and hard refreshes just work with zero extra build steps.
export function App() {
  return (
    <RiderOneProvider>
      <RiderTwoProvider>
        <CourseProvider>
          <HashRouter>
            <div className="min-h-screen bg-bg text-fg">
              <NavBar />
              <Routes>
                <Route path="/" element={<TourModePage />} />
                <Route path="/tour" element={<TourModePage />} />
                <Route path="/simulator" element={<SimulatorPage />} />
                <Route path="/methodology" element={<MethodologyPage />} />
                <Route path="/about" element={<AboutPage />} />
              </Routes>
              <Footer />
            </div>
          </HashRouter>
        </CourseProvider>
      </RiderTwoProvider>
    </RiderOneProvider>
  );
}
