import { create } from 'zustand';
import { withPersist, PERSIST_VERSIONS } from './persistence';
import {
  INITIAL_ITEMS, INITIAL_RECIPES,
  INITIAL_SUPPLIERS, INITIAL_ITEM_CATEGORIES,
} from '../data/initialData';

export const useCatalogStore = create(
  withPersist(
    'ocash-catalog',
    (set, get) => ({
      items:          INITIAL_ITEMS,
      recipes:        INITIAL_RECIPES,
      suppliers:      INITIAL_SUPPLIERS,
      itemCategories: INITIAL_ITEM_CATEGORIES,

      // ── Items ────────────────────────────────────────────
      setItems:    (items)      => set({ items }),
      addItem:     (item)       => set(s => ({ items: [...s.items, item] })),
      updateItem:  (id, upd)    => set(s => ({ items: s.items.map(i => i.id === id ? { ...i, ...upd } : i) })),
      deleteItem:  (id)         => set(s => ({ items: s.items.filter(i => i.id !== id) })),

      updateItemCost: (itemId, newCost) => {
        const oldCost = get().items.find(i => i.id === itemId)?.cost;
        if (!newCost || newCost === oldCost) return;
        set(s => ({
          items: s.items.map(i => i.id === itemId ? { ...i, cost: newCost } : i),
          recipes: s.recipes.map(recipe => {
            if (!recipe.ingredients?.some(ing => ing.itemId === itemId)) return recipe;
            return { ...recipe, ingredients: recipe.ingredients.map(ing =>
              ing.itemId === itemId ? { ...ing, cost: newCost } : ing) };
          }),
        }));
      },

      // ── Recipes ──────────────────────────────────────────
      setRecipes:    (recipes)  => set({ recipes }),
      addRecipe:     (r)        => set(s => ({ recipes: [...s.recipes, r] })),
      updateRecipe:  (id, upd)  => set(s => ({ recipes: s.recipes.map(r => r.id === id ? { ...r, ...upd } : r) })),
      deleteRecipe:  (id)       => set(s => ({ recipes: s.recipes.filter(r => r.id !== id) })),

      // ── Suppliers ────────────────────────────────────────
      setSuppliers:   (suppliers) => set({ suppliers }),
      addSupplier:    (s2)        => set(s => ({ suppliers: [...s.suppliers, s2] })),
      updateSupplier: (id, upd)   => set(s => ({ suppliers: s.suppliers.map(s2 => s2.id === id ? { ...s2, ...upd } : s2) })),
      deleteSupplier: (id)        => set(s => ({ suppliers: s.suppliers.filter(s2 => s2.id !== id) })),

      // ── Categories ───────────────────────────────────────
      setItemCategories: (cats) => set({ itemCategories: cats }),
      addItemCategory:   (name) => set(s => ({
        itemCategories: s.itemCategories.includes(name) ? s.itemCategories : [...s.itemCategories, name],
      })),
      deleteItemCategory: (name) => set(s => ({ itemCategories: s.itemCategories.filter(c => c !== name) })),

      // ── Selectors ────────────────────────────────────────
      getItemById:     (id) => get().items.find(i => i.id === id),
      getRecipeById:   (id) => get().recipes.find(r => r.id === id),
      getSupplierById: (id) => get().suppliers.find(s => s.id === id),
    }),
    (state) => ({
      items:          state.items,
      recipes:        state.recipes,
      suppliers:      state.suppliers,
      itemCategories: state.itemCategories,
    }),
    PERSIST_VERSIONS.catalog
  )
);
