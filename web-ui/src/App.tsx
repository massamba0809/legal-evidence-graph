import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LazyMotion, MotionConfig } from 'framer-motion'
import { lazy, Suspense } from 'react'
import { Route, Switch } from 'wouter'
import { GlobalDialogs } from '@/components/GlobalDialogs'
import { Splash } from '@/components/splash/Splash'
import { Toaster } from '@/components/ui/toast'
import { useAppearance } from '@/hooks/useAppearance'
import { useReducedMotion } from '@/hooks/useMotion'
import { fr } from '@/i18n/fr'
import HomePage from '@/pages/HomePage'

const ConversationPage = lazy(() => import('@/pages/ConversationPage'))
const DesignPage = lazy(() => import('@/pages/DesignPage'))
const CreditsPage = lazy(() => import('@/pages/CreditsPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))
const GraphPage = lazy(() => import('@/pages/GraphPage'))
const SourcesPage = lazy(() => import('@/pages/SourcesPage'))

const loadMotionFeatures = () => import('@/lib/motion-features').then((m) => m.default)

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } })

function PageFallback() {
  return (
    <div className="grid h-dvh place-items-center bg-bg text-muted" role="status">
      {fr.app.loading}
    </div>
  )
}

export function App() {
  useAppearance()
  const reduced = useReducedMotion()
  return (
    <QueryClientProvider client={queryClient}>
      <LazyMotion features={loadMotionFeatures} strict>
        <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
          <Splash />
          <Suspense fallback={<PageFallback />}>
            <Switch>
              <Route path="/" component={HomePage} />
              <Route path="/c/:id">{(params) => <ConversationPage id={params.id} />}</Route>
              <Route path="/graphe" component={GraphPage} />
              <Route path="/sources" component={SourcesPage} />
              <Route path="/design" component={DesignPage} />
              <Route path="/credits" component={CreditsPage} />
              <Route component={NotFoundPage} />
            </Switch>
          </Suspense>
          <GlobalDialogs />
          <Toaster />
        </MotionConfig>
      </LazyMotion>
    </QueryClientProvider>
  )
}
