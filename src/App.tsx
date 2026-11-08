import BackgroundVideo from './components/BackgroundVideo';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Walkthrough from './components/Walkthrough';
import ProjectTiles from './components/ProjectTiles';
import Interests from './components/Interests';
import Footer from './components/Footer';

export default function App() {
  return (
    <>
      <BackgroundVideo />
      <Navbar />
      <Hero />
      <Walkthrough />
      <ProjectTiles />
      <Interests />
      <Footer />
    </>
  );
}
