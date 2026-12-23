import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import BottomNav from './components/BottomNav'
import SessionGate from './components/SessionGate'
import AccountPage from './pages/AccountPage'
import CalendarPage from './pages/CalendarPage'
import RecipeFormPage from './pages/RecipeFormPage'
import ImportRecipePage from './pages/ImportRecipePage'
import RecipeDetailPage from './pages/RecipeDetailPage'
import RecipeFolderPage from './pages/RecipeFolderPage'
import RecipesPage from './pages/RecipesPage'
import ShareTargetPage from './pages/ShareTargetPage'
import { getSelection } from './lib/recipes'
import { useCanEditRecipes } from './lib/session'

// Pages d'écriture : un invité est renvoyé vers la liste des recettes
function OwnerRoute({ children }) {
  return useCanEditRecipes() ? children : <Navigate to="/recipes" replace />
}

function AppLayout() {
  const { pathname, search } = useLocation()
  // Choix d'une recette depuis le planning : la barre de navigation est masquée
  const isPickingRecipe = pathname.startsWith('/recipes') && getSelection(new URLSearchParams(search)) != null
  // Fiche recette : sa barre « Ajouter au planning » prend la place de la navigation
  const isRecipeDetail = /^\/recipes\/(?!new$|import$)[^/]+$/.test(pathname)
  const hideNav = isPickingRecipe || isRecipeDetail

  return (
    <SessionGate>
      <main className={hideNav ? (isRecipeDetail ? '' : 'pb-[max(16px,env(safe-area-inset-bottom))]') : 'pb-(--bottom-nav-space)'}>
        <Routes>
          <Route path="/" element={<CalendarPage />} />
          <Route path="/recipes" element={<RecipesPage />} />
          <Route path="/recipes/folder/:folderId" element={<RecipeFolderPage />} />
          <Route path="/recipes/new" element={<OwnerRoute><RecipeFormPage /></OwnerRoute>} />
          <Route path="/recipes/import" element={<OwnerRoute><ImportRecipePage /></OwnerRoute>} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/share-target" element={<ShareTargetPage />} />
          <Route path="/recipes/:id/edit" element={<OwnerRoute><RecipeFormPage /></OwnerRoute>} />
          <Route path="/recipes/:id" element={<RecipeDetailPage />} />
        </Routes>
      </main>

      {/* Masquée sans être démontée, pour garder la mémoire des onglets */}
      <BottomNav hidden={hideNav} />
    </SessionGate>
  )
}

export default AppLayout
