import { getCode, rejectCode } from './session'

const API_URL = import.meta.env.VITE_API_URL ?? 'https://meal-organizer-back.vercel.app'

function normalizeRecipe(recipe) {
  if (!recipe) {
    return recipe
  }

  const categories = Array.isArray(recipe.categories) ? recipe.categories : []
  const months = Array.isArray(recipe.months) ? recipe.months : []
  const steps = Array.isArray(recipe.steps) ? recipe.steps : []

  const primaryCategory = recipe.category ?? categories.find((category) => category && !category.is_default)?.name ?? categories[0]?.name ?? null

  const similarRecipes = Array.isArray(recipe.similarRecipes)
    ? recipe.similarRecipes.map(normalizeRecipe)
    : []

  return {
    ...recipe,
    imageUrl: recipe.imageUrl ?? null,
    category: primaryCategory,
    sourceUrl: recipe.sourceUrl ?? null,
    createdAt: recipe.createdAt ?? null,
    type: recipe.type ?? null,
    restrictedDetail: Boolean(recipe.restrictedDetail),
    cookCount: Number.isInteger(recipe.cookCount) ? recipe.cookCount : 0,
    categories,
    months,
    steps,
    similarRecipes,
  }
}

function toQueryString(params = {}) {
  const searchParams = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    if (typeof value === 'string' && value.trim() === '') return
    searchParams.set(key, String(value))
  })

  const query = searchParams.toString()
  return query ? `?${query}` : ''
}

function normalizeRecipeListResponse(data) {
  if (Array.isArray(data)) {
    return {
      items: data.map(normalizeRecipe),
      page: 1,
      limit: data.length,
      hasMore: false,
    }
  }

  return {
    ...data,
    items: Array.isArray(data?.items) ? data.items.map(normalizeRecipe) : [],
  }
}

// `preview_images` et `season_count` n'existent qu'avec un backend à jour
function normalizeCategory(category) {
  return {
    ...category,
    recipe_count: Number.isInteger(category?.recipe_count) ? category.recipe_count : 0,
    preview_images: Array.isArray(category?.preview_images)
      ? category.preview_images.filter((url) => typeof url === 'string' && url !== '').slice(0, 3)
      : [],
    season_count: Number.isInteger(category?.season_count) ? category.season_count : null,
  }
}

function toCount(value) {
  return Number.isInteger(value) && value >= 0 ? value : null
}

function normalizeRecipeStats(data) {
  if (toCount(data?.total) == null) {
    throw new Error('Statistiques des recettes indisponibles')
  }

  return {
    total: data.total,
    seasonal: toCount(data.seasonal),
    favorites: toCount(data.favorites),
    toComplete: toCount(data.toComplete),
    suggestions: toCount(data.suggestions),
  }
}

function normalizeMealPlanDays(data) {
  const normalizeMealPlanItem = (item) => {
    if (!item) return item

    return {
      ...item,
      recipeId: item.recipeId ?? item.recipe_id ?? null,
      createdAt: item.createdAt ?? item.created_at ?? null,
      recipe: normalizeRecipe(item.recipe),
    }
  }

  if (Array.isArray(data)) {
    return data.map((day) => ({
      ...day,
      lunchItems: Array.isArray(day.lunchItems)
        ? day.lunchItems.map(normalizeMealPlanItem)
        : Array.isArray(day.lunch_items)
          ? day.lunch_items.map(normalizeMealPlanItem)
          : [],
      dinnerItems: Array.isArray(day.dinnerItems)
        ? day.dinnerItems.map(normalizeMealPlanItem)
        : Array.isArray(day.dinner_items)
          ? day.dinner_items.map(normalizeMealPlanItem)
          : [],
    }))
  }

  if (data?.days && Array.isArray(data.days)) {
    return {
      ...data,
      days: data.days.map((day) => ({
        ...day,
        lunchItems: Array.isArray(day.lunchItems)
          ? day.lunchItems.map(normalizeMealPlanItem)
          : Array.isArray(day.lunch_items)
            ? day.lunch_items.map(normalizeMealPlanItem)
            : [],
        dinnerItems: Array.isArray(day.dinnerItems)
          ? day.dinnerItems.map(normalizeMealPlanItem)
          : Array.isArray(day.dinner_items)
            ? day.dinner_items.map(normalizeMealPlanItem)
            : [],
      })),
    }
  }

  return data
}

// code : code personnel à utiliser à la place de celui de la personne connectée
async function apiRequest(path, { code = getCode(), ...options } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(code ? { Authorization: `Bearer ${code}` } : {}),
      ...(options.headers ?? {}),
    },
    ...options,
  })

  if (response.status === 401) rejectCode(code)

  if (!response.ok) {
    let message = 'Une erreur est survenue.'
    let details = null

    try {
      const data = await response.json()
      details = data
      if (data?.message) {
        message = data.message
      } else if (data?.error) {
        message = data.error
      }
    } catch {
      // Keep default message when backend does not send JSON.
    }

    const apiError = new Error(message)
    apiError.status = response.status
    apiError.details = details
    throw apiError
  }

  if (response.status === 204) {
    return null
  }

  return response.json()
}

export const api = {
  getMe: (code) => apiRequest('/api/me', code ? { code } : {}),
  getUsers: () => apiRequest('/api/users'),
  createGuest: (name) => apiRequest('/api/users', { method: 'POST', body: JSON.stringify({ name }) }),
  renewGuestLink: (id) => apiRequest(`/api/users/${id}/code`, { method: 'POST' }),
  removeGuest: (id) => apiRequest(`/api/users/${id}`, { method: 'DELETE' }),
  getMealPlan: async (week) => normalizeMealPlanDays(await apiRequest(`/api/meal-plan?week=${week}`)),
  createMealPlanItem: ({ date, slot, type, recipeId, note, position }) =>
    apiRequest('/api/meal-plan/items', {
      method: 'POST',
      body: JSON.stringify({ date, slot, type, recipeId, note, position }),
    }),
  updateMealPlanItem: (id, payload) =>
    apiRequest(`/api/meal-plan/items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  // keepalive : la requête aboutit même si la page se ferme juste après
  removeMealPlanItem: ({ id, keepalive = false }) =>
    apiRequest(`/api/meal-plan/items/${id}`, {
      method: 'DELETE',
      keepalive,
    }),
  clearMealSlot: ({ date, slot }) =>
    apiRequest(`/api/meal-plan/${date}/${slot}`, {
      method: 'DELETE',
    }),
  getRecipes: async (filters = {}) => {
    const data = await apiRequest(`/api/recipes${toQueryString(filters)}`)
    return Array.isArray(data) ? data.map(normalizeRecipe) : data
  },
  getRecipesPage: async (filters = {}) => {
    const result = normalizeRecipeListResponse(await apiRequest(`/api/recipes${toQueryString(filters)}`))

    // Un backend sans favoris ignore `favorite` et renverrait toutes les recettes
    if (filters.favorite && result.items.some((recipe) => typeof recipe.isFavorite !== 'boolean')) {
      return { ...result, items: [], hasMore: false, favoritesUnsupported: true }
    }

    return result
  },
  getRecipeStats: async () => normalizeRecipeStats(await apiRequest('/api/recipes/stats')),
  getRecipeSuggestions: async (filters = {}) =>
    normalizeRecipeListResponse(await apiRequest(`/api/recipes/suggestions${toQueryString(filters)}`)),
  getRecipeById: async (id) => normalizeRecipe(await apiRequest(`/api/recipes/${id}`)),
  createRecipe: async (payload) => normalizeRecipe(await apiRequest('/api/recipes', {
    method: 'POST',
    body: JSON.stringify(payload),
  })),
  updateRecipe: async (id, payload) => normalizeRecipe(await apiRequest(`/api/recipes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })),
  setRecipeFavorite: async (id, isFavorite) => {
    const recipe = await apiRequest(`/api/recipes/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ isFavorite }),
    })
    // Un backend sans favoris ne renvoie pas `isFavorite`
    if (typeof recipe?.isFavorite !== 'boolean') {
      throw new Error('Les favoris ne sont pas encore disponibles')
    }
    return normalizeRecipe(recipe)
  },
  deleteRecipe: (id) => apiRequest(`/api/recipes/${id}`, {
    method: 'DELETE',
  }),
  // Lit la page et propose une fiche, sans rien enregistrer
  previewImport: (url) => apiRequest('/api/recipes/import/preview', {
    method: 'POST',
    body: JSON.stringify({ url }),
  }),
  // Valeurs nutritionnelles d'une liste d'ingrédients, sans rien enregistrer
  analyzeIngredients: (payload) => apiRequest('/api/recipes/analyze', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  searchFoods: (search) => apiRequest(`/api/foods${toQueryString({ search })}`),
  getCategories: async (withCount = true) => {
    const data = await apiRequest(`/api/categories${toQueryString({ withCount })}`)
    return Array.isArray(data) ? data.map(normalizeCategory) : []
  },
  createCategory: (payload) => apiRequest('/api/categories', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  updateCategory: (id, payload) => apiRequest(`/api/categories/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  deleteCategory: (id) => apiRequest(`/api/categories/${id}`, {
    method: 'DELETE',
  }),
  setRecipeCategories: (recipeId, categoryIds) => apiRequest(`/api/recipes/${recipeId}/categories`, {
    method: 'POST',
    body: JSON.stringify({ categoryIds }),
  }),
  getCategoryRecipes: async (categoryId, search = '') => {
    const data = await apiRequest(`/api/categories/${categoryId}/recipes${toQueryString({ search })}`)
    return Array.isArray(data) ? data.map(normalizeRecipe) : data
  },
}
