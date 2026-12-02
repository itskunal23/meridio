import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { Shell } from './components/Shell'
import Login from './pages/Login'
import Landing from './pages/Landing'
import Pricing from './pages/Pricing'
import NotFound from './pages/NotFound'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Capture = lazy(() => import('./pages/Capture'))
const Projects = lazy(() => import('./pages/Projects'))
const ProjectDetail = lazy(() => import('./pages/ProjectDetail'))
const Accomplishments = lazy(() => import('./pages/Accomplishments'))
const AccomplishmentDetail = lazy(() => import('./pages/AccomplishmentDetail'))
const Review = lazy(() => import('./pages/Review'))
const Impact = lazy(() => import('./pages/Impact'))
const Portfolio = lazy(() => import('./pages/Portfolio'))
const Settings = lazy(() => import('./pages/Settings'))
const PublicPortfolio = lazy(() => import('./pages/PublicPortfolio'))

function Loading() {
  return (
    <div className="page" role="status" aria-label="Loading">
      <div className="skeleton" style={{ width: 220, height: 28, marginBottom: 24 }} />
      <div className="skeleton" style={{ width: '60%', marginBottom: 10 }} />
      <div className="skeleton" style={{ width: '45%' }} />
    </div>
  )
}

function ScrollAndFocus() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  return (
    <>
      <ScrollAndFocus />
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/login" element={<Login mode="login" />} />
          <Route path="/signup" element={<Login mode="signup" />} />
          <Route path="/p/:handle" element={<PublicPortfolio />} />
          <Route path="/app" element={<Shell />}>
            <Route index element={<Dashboard />} />
            <Route path="capture" element={<Capture />} />
            <Route path="projects" element={<Projects />} />
            <Route path="projects/:id" element={<ProjectDetail />} />
            <Route path="accomplishments" element={<Accomplishments />} />
            <Route path="accomplishments/:id" element={<AccomplishmentDetail />} />
            <Route path="review" element={<Review />} />
            <Route path="impact" element={<Impact />} />
            <Route path="portfolio" element={<Portfolio />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  )
}
