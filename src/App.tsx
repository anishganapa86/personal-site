import BackgroundVideo from './components/BackgroundVideo';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Walkthrough from './components/Walkthrough';
import Microscope from './components/Microscope';
import ProjectTiles from './components/ProjectTiles';
import LoadingGate from './components/LoadingGate';
import Interests from './components/Interests';
import ThankYou from './components/ThankYou';
import Footer from './components/Footer';

export default function App() {
  return (
    <>
      <BackgroundVideo />
      <Navbar />
      <Hero />
      <Walkthrough />
      <Microscope />
      <ProjectTiles />
      <LoadingGate />
      <Interests />
      <ThankYou />
      <Footer />
    </>
  );
}
