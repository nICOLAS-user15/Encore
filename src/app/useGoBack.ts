import { useLocation, useNavigate } from 'react-router'
import { isFirstPage } from './routeHandle'

/** What "Voltar" does on an inner screen (`backTo` = the parent, from the route handle). */
export function useGoBack(backTo: string | undefined): () => void {
  const navigate = useNavigate()
  const location = useLocation()
  return () => {
    // First page of the session (e.g. the app opened straight here, or on the workout
    // in progress). There is nowhere to "go back" to, so we go to the parent screen.
    if (isFirstPage(location) && backTo) {
      void navigate(backTo, { replace: true })
    } else {
      void navigate(-1)
    }
  }
}
