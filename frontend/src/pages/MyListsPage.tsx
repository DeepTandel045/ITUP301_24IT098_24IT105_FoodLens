import React, { useEffect, useState, useCallback } from 'react';
import { smartBasketService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { ShoppingList, IndianFoodItem, ShoppingListItem } from '../types';
import {
  ShoppingBag,
  CheckSquare,
  Square,
  Trash2,
  Plus,
  Search,
  X,
  Sparkles,
} from 'lucide-react';

interface MyListsPageProps {
  onNavigate: (tab: string, data?: any) => void;
}

export const MyListsPage: React.FC<MyListsPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [selectedList, setSelectedList] = useState<ShoppingList | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isOffline, setIsOffline] = useState<boolean>(!navigator.onLine);

  const cacheKey = user ? `foodlens_saved_lists_cache_user_${user.id}` : 'foodlens_saved_lists_cache_guest';

  // Add Item Picker Modal state (Gen-Z / Global Packaged / Indian Staples + Custom)
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [catalogue, setCatalogue] = useState<IndianFoodItem[]>([]);
  const [catalogueLoading, setCatalogueLoading] = useState<boolean>(false);
  const [catalogueSearch, setCatalogueSearch] = useState<string>('');
  const [catalogueFilter, setCatalogueFilter] = useState<'all' | 'genz' | 'staples' | 'snacks'>('all');

  // Quick custom item form inside modal
  const [customName, setCustomName] = useState('');
  const [customPack, setCustomPack] = useState('1 pack');
  const [customPrice, setCustomPrice] = useState('120');

  const checkLocalCache = useCallback(() => {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        setLists(parsed);
        setSelectedList(parsed.length > 0 ? parsed[0] : null);
      } catch (e) {
        console.error(e);
        setLists([]);
        setSelectedList(null);
      }
    } else {
      setLists([]);
      setSelectedList(null);
    }
  }, [cacheKey]);

  const fetchLists = useCallback(async () => {
    setLoading(true);
    // Clean up legacy shared cache key so lists never leak across accounts
    localStorage.removeItem('foodlens_saved_lists_cache');
    try {
      const serverLists = await smartBasketService.getShoppingLists();
      const safeLists = Array.isArray(serverLists) ? serverLists : [];
      setLists(safeLists);
      setSelectedList(safeLists.length > 0 ? safeLists[0] : null);
      localStorage.setItem(cacheKey, JSON.stringify(safeLists));
    } catch {
      checkLocalCache();
    } finally {
      setLoading(false);
    }
  }, [cacheKey, checkLocalCache]);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    fetchLists();
    smartBasketService.getCatalogue().then(setCatalogue).catch(console.error);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [fetchLists]);

  const openAddItemModal = async () => {
    setShowAddModal(true);
    if (catalogue.length === 0) {
      setCatalogueLoading(true);
      try {
        const items = await smartBasketService.getCatalogue();
        setCatalogue(items);
      } catch (err) {
        console.error('Failed to load catalogue:', err);
      } finally {
        setCatalogueLoading(false);
      }
    }
  };

  const syncSelectedListState = (updatedList: ShoppingList) => {
    setSelectedList(updatedList);
    setLists(prev => {
      const next = prev.map(l => (l.id === updatedList.id ? updatedList : l));
      localStorage.setItem(cacheKey, JSON.stringify(next));
      return next;
    });
  };

  const handleToggleItem = async (listId: number, itemId: number, currentStatus: boolean) => {
    if (!selectedList) return;

    const updatedItems = selectedList.items.map(item =>
      item.id === itemId ? { ...item, is_purchased: !currentStatus } : item
    );
    const updatedList = { ...selectedList, items: updatedItems };
    syncSelectedListState(updatedList);

    try {
      await smartBasketService.updateListItem(listId, itemId, { is_purchased: !currentStatus });
    } catch {
      localStorage.setItem(`foodlens_list_${listId}`, JSON.stringify(updatedList));
    }
  };

  const handleAddCatalogueItem = async (food: IndianFoodItem) => {
    if (!selectedList) return;
    const payload = {
      food_item_id: food.id,
      name: food.name,
      hindi_name: null,
      category: food.category,
      pack_size: food.pack_size,
      quantity: 1,
      estimated_price_inr: food.estimated_price_inr,
      price_provenance: food.price_provenance,
      is_purchased: false,
      rationale: `Prefer: ${food.brand} • ${food.key_benefit || 'Added from FoodLens catalogue'}`,
      nutrition_snapshot: {
        energy_kcal: food.energy_kcal,
        protein_g: food.protein_g,
        fiber_g: food.fiber_g,
        sugars_g: food.sugars_g,
        sodium_mg: food.sodium_mg,
      },
    };

    try {
      const created = await smartBasketService.addItemToList(selectedList.id, payload);
      const updatedItems = [...(selectedList.items || []), created];
      const total = updatedItems.reduce((sum, i) => sum + i.estimated_price_inr * i.quantity, 0);
      syncSelectedListState({
        ...selectedList,
        items: updatedItems,
        total_estimated_cost_inr: Math.round(total * 100) / 100,
      });
      setShowAddModal(false);
    } catch {
      const localItem: ShoppingListItem = { ...payload, id: Date.now() };
      const updatedItems = [...(selectedList.items || []), localItem];
      const total = updatedItems.reduce((sum, i) => sum + i.estimated_price_inr * i.quantity, 0);
      syncSelectedListState({
        ...selectedList,
        items: updatedItems,
        total_estimated_cost_inr: Math.round(total * 100) / 100,
      });
      setShowAddModal(false);
    }
  };

  const handleAddCustomItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedList || !customName.trim()) return;
    const price = Math.max(0, Number(customPrice) || 0);
    const payload = {
      name: customName.trim(),
      category: 'global_packaged',
      pack_size: customPack.trim() || '1 unit',
      quantity: 1,
      estimated_price_inr: price,
      price_provenance: 'user_custom_entry',
      is_purchased: false,
      rationale: 'Custom item added by user',
      nutrition_snapshot: {},
    };

    try {
      const created = await smartBasketService.addItemToList(selectedList.id, payload);
      const updatedItems = [...(selectedList.items || []), created];
      const total = updatedItems.reduce((sum, i) => sum + i.estimated_price_inr * i.quantity, 0);
      syncSelectedListState({
        ...selectedList,
        items: updatedItems,
        total_estimated_cost_inr: Math.round(total * 100) / 100,
      });
    } catch {
      const localItem: ShoppingListItem = { ...payload, id: Date.now() };
      const updatedItems = [...(selectedList.items || []), localItem];
      const total = updatedItems.reduce((sum, i) => sum + i.estimated_price_inr * i.quantity, 0);
      syncSelectedListState({
        ...selectedList,
        items: updatedItems,
        total_estimated_cost_inr: Math.round(total * 100) / 100,
      });
    }
    setCustomName('');
    setCustomPack('1 pack');
    setCustomPrice('120');
    setShowAddModal(false);
  };

  const handleRemoveItem = async (listId: number, itemId: number) => {
    if (!selectedList) return;
    const updatedItems = (selectedList.items || []).filter(i => i.id !== itemId);
    const total = updatedItems.reduce((sum, i) => sum + i.estimated_price_inr * i.quantity, 0);
    syncSelectedListState({
      ...selectedList,
      items: updatedItems,
      total_estimated_cost_inr: Math.round(total * 100) / 100,
    });
    try {
      await smartBasketService.removeItemFromList(listId, itemId);
    } catch (err) {
      console.error('Failed to remove item from server:', err);
    }
  };

  const handleDeleteList = async (listId: number) => {
    if (!window.confirm('Delete this shopping checklist?')) return;
    try {
      await smartBasketService.deleteShoppingList(listId);
      setLists(prev => {
        const next = prev.filter(l => l.id !== listId);
        localStorage.setItem(cacheKey, JSON.stringify(next));
        if (selectedList?.id === listId) {
          setSelectedList(next.length > 0 ? next[0] : null);
        }
        return next;
      });
    } catch (err) {
      console.error(err);
    }
  };

  const filteredCatalogue = catalogue.filter(i => {
    const q = catalogueSearch.toLowerCase();
    const matchesSearch =
      !q ||
      i.name.toLowerCase().includes(q) ||
      (i.brand && i.brand.toLowerCase().includes(q)) ||
      (i.hindi_name && i.hindi_name.includes(catalogueSearch));
    if (!matchesSearch) return false;
    if (catalogueFilter === 'genz') {
      return !i.is_staple || (i.dietary_tags || []).includes('genz');
    }
    if (catalogueFilter === 'staples') {
      return i.is_staple;
    }
    if (catalogueFilter === 'snacks') {
      return i.category === 'healthy_snacks' || i.category === 'nuts_seeds';
    }
    return true;
  });

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#164B3A] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-[#DDF3E7] text-[#164B3A] inline-block mb-1">
            Shopping Checklists
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-[#17201C] tracking-tight">My Shopping Lists</h1>
          <p className="text-xs text-[#5A6561] font-semibold">
            Reopen, add Gen-Z, global & Indian items, and check off groceries while shopping.
          </p>
        </div>

        <button
          onClick={() => onNavigate('smart_basket')}
          className="px-5 py-3 rounded-[16px] text-xs font-black bg-[#164B3A] text-white hover:bg-[#0F3629] flex items-center gap-2 shadow-xs shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#DDF3E7]" />
          Plan New Smart Basket
        </button>
      </div>

      {isOffline && (
        <div className="p-3 rounded-[14px] bg-[#FEF2F2] border border-[#E8785D]/30 text-xs font-bold text-[#E8785D] flex items-center gap-2">
          <span>
            ⚡ Offline Mode: Working from local device cache. Checkbox updates are saved locally and will sync when
            reconnected.
          </span>
        </div>
      )}

      {lists.length === 0 ? (
        <div className="card-fresh p-12 text-center space-y-4 max-w-md mx-auto">
          <ShoppingBag className="w-12 h-12 mx-auto text-[#164B3A]/30" />
          <h3 className="text-base font-black text-[#17201C]">No Saved Checklists Yet</h3>
          <p className="text-xs text-[#5A6561] font-semibold">
            Use the Smart Basket planner to personalize Indian staples, Gen-Z snacks & global packaged items and save your
            first checklist!
          </p>
          <button
            onClick={() => onNavigate('smart_basket')}
            className="px-5 py-2.5 rounded-[14px] text-xs font-black bg-[#164B3A] text-white hover:bg-[#0F3629] cursor-pointer"
          >
            Create a Shopping Plan Now
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-3 gap-6 items-start">
          {/* Lists Overview Sidebar */}
          <div className="space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#5A6561] px-1">
              Saved Lists ({lists.length})
            </h3>
            {lists.map(l => {
              const isSelected = selectedList?.id === l.id;
              const purchased = l.items?.filter(i => i.is_purchased).length || 0;
              const total = l.items?.length || 0;
              return (
                <div
                  key={l.id}
                  onClick={() => setSelectedList(l)}
                  className={`card-fresh p-4 cursor-pointer transition-all border ${
                    isSelected
                      ? 'border-2 border-[#164B3A] bg-[#DDF3E7]/30 shadow-xs'
                      : 'border-[#E5E9E6] hover:border-[#164B3A]/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="font-black text-xs text-[#17201C] truncate">{l.title}</h4>
                    <span className="text-[10px] font-bold text-[#164B3A]">₹{l.total_estimated_cost_inr}</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[#5A6561] font-semibold">
                    <span>
                      {purchased} / {total} purchased
                    </span>
                    <span className="capitalize">{l.shopping_duration}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Checklist Details */}
          {selectedList && (
            <div className="md:col-span-2 space-y-4">
              <div className="card-fresh p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E6] pb-4">
                  <div>
                    <h2 className="text-lg font-black text-[#17201C]">{selectedList.title}</h2>
                    <p className="text-xs text-[#5A6561] font-medium">
                      Budget: ₹{selectedList.budget_inr} • Est. Cost: ₹{selectedList.total_estimated_cost_inr}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={openAddItemModal}
                      className="px-3.5 py-2 rounded-xl text-xs font-black bg-[#DDF3E7] text-[#164B3A] hover:bg-[#164B3A] hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Gen-Z / Global Item
                    </button>
                    <button
                      onClick={() => handleDeleteList(selectedList.id)}
                      className="p-2 rounded-xl text-[#5A6561] hover:text-[#E8785D] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                      title="Delete list"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Budget-Aware Brand Suggestions for Remaining Budget */}
                {(() => {
                  const remaining = Math.round((selectedList.budget_inr - selectedList.total_estimated_cost_inr) * 100) / 100;
                  const existingNames = new Set((selectedList.items || []).map(i => i.name.toLowerCase()));
                  const picks = catalogue
                    .filter(
                      c =>
                        !c.is_staple &&
                        !existingNames.has(c.name.toLowerCase()) &&
                        c.estimated_price_inr <= Math.max(remaining, 0)
                    )
                    .slice(0, 3);
                  if (picks.length === 0) return null;
                  return (
                    <div className="p-4 rounded-2xl bg-[#DDF3E7]/40 border border-[#164B3A]/20 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#164B3A] flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" /> Brand Picks You Can Add Within Remaining ₹{remaining}
                        </span>
                      </div>
                      <div className="grid sm:grid-cols-3 gap-2">
                        {picks.map(pick => (
                          <div
                            key={pick.id}
                            className="p-2.5 rounded-xl bg-white border border-[#E5E9E6] flex flex-col justify-between gap-2"
                          >
                            <div>
                              <h5 className="text-[11px] font-black text-[#17201C] leading-snug">{pick.name}</h5>
                              <p className="text-[10px] text-[#5A6561] font-semibold mt-0.5">
                                Prefer: <strong className="text-[#164B3A]">{pick.brand}</strong>
                              </p>
                            </div>
                            <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                              <span className="text-[11px] font-black text-[#164B3A]">
                                ₹{pick.estimated_price_inr} · {pick.pack_size}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleAddCatalogueItem(pick)}
                                className="px-2.5 py-1 rounded-lg bg-[#164B3A] text-white text-[10px] font-black hover:bg-[#0F3629] cursor-pointer"
                              >
                                + Add
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Items */}
                <div className="space-y-2.5">
                  {selectedList.items?.map(item => (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-[16px] border border-[#E5E9E6] transition-all flex items-center justify-between gap-3 ${
                        item.is_purchased ? 'bg-[#F8F8F4] opacity-60 border-dashed' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          onClick={() => item.id && handleToggleItem(selectedList.id, item.id, item.is_purchased)}
                          className="text-[#164B3A] cursor-pointer"
                        >
                          {item.is_purchased ? (
                            <CheckSquare className="w-5 h-5 text-[#164B3A]" />
                          ) : (
                            <Square className="w-5 h-5 text-[#5A6561]" />
                          )}
                        </button>

                        <div className="min-w-0">
                          <h4
                            className={`text-xs font-black truncate ${
                              item.is_purchased ? 'line-through text-[#5A6561]' : 'text-[#17201C]'
                            }`}
                          >
                            {item.name}
                          </h4>
                          <p className="text-[10px] text-[#5A6561] font-medium">
                            Qty: {item.quantity} • {item.pack_size}
                          </p>
                          {item.rationale && (
                            <p className="text-[10px] text-[#164B3A] font-semibold truncate mt-0.5">{item.rationale}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <span className="text-xs font-black text-[#17201C] block">
                            ₹{item.estimated_price_inr * item.quantity}
                          </span>
                          <span className="text-[9px] font-bold text-[#5A6561]">@ ₹{item.estimated_price_inr}</span>
                        </div>
                        {item.id && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(selectedList.id, item.id!)}
                            className="p-1.5 rounded-lg text-[#5A6561] hover:text-[#E8785D] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Item Modal (Gen-Z / Global Packaged / Indian Staples + Custom) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white rounded-[24px] border border-[#E5E9E6] p-6 shadow-2xl space-y-4 max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#E5E9E6] pb-3">
              <div>
                <h3 className="font-black text-base text-[#17201C] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#164B3A]" /> Add Item to Checklist
                </h3>
                <p className="text-[11px] text-[#5A6561] font-medium">
                  Browse Gen-Z & global packaged items available in India, Indian staples, or add a custom item
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-full text-[#5A6561] hover:text-[#17201C] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'All Items' },
                { id: 'genz', label: 'Gen-Z & Global Packaged' },
                { id: 'staples', label: 'Indian Staples' },
                { id: 'snacks', label: 'Snacks & Drinks' },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCatalogueFilter(tab.id as any)}
                  className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                    catalogueFilter === tab.id
                      ? 'bg-[#164B3A] text-white'
                      : 'bg-[#F8F8F4] text-[#5A6561] border border-[#E5E9E6] hover:border-[#164B3A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#5A6561] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search greek yogurt, oat milk, protein bar, quinoa, dal..."
                value={catalogueSearch}
                onChange={e => setCatalogueSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-[14px] bg-[#F8F8F4] border border-[#E5E9E6] text-xs font-bold text-[#17201C] focus:outline-none focus:border-[#164B3A]"
              />
            </div>

            {/* Catalogue List */}
            <div className="overflow-y-auto space-y-2 flex-1 pr-1">
              {catalogueLoading ? (
                <div className="py-8 text-center text-xs font-bold text-[#5A6561]">Loading catalogue...</div>
              ) : filteredCatalogue.length > 0 ? (
                filteredCatalogue.map(food => (
                  <div
                    key={food.id}
                    onClick={() => handleAddCatalogueItem(food)}
                    className="p-3 rounded-[16px] border border-[#E5E9E6] hover:border-[#164B3A] hover:bg-[#F8F8F4] cursor-pointer transition-all flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="font-black text-xs text-[#17201C] group-hover:text-[#164B3A]">
                          {food.name}
                        </h4>
                        {!food.is_staple && (
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Gen-Z / Packaged
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#5A6561] font-medium">
                        Prefer: <strong className="text-[#17201C]">{food.brand}</strong> • {food.pack_size} • {food.protein_g}g Protein • {food.fiber_g}g Fiber
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-black text-xs text-[#164B3A]">₹{food.estimated_price_inr}</span>
                      <span className="text-xs font-black p-1.5 rounded-full bg-[#DDF3E7] text-[#164B3A] group-hover:bg-[#164B3A] group-hover:text-white transition-colors">
                        +
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-[#5A6561] font-semibold">
                  No matching items found in catalogue — add a custom item below.
                </div>
              )}
            </div>

            {/* Quick Custom Item Entry */}
            <form onSubmit={handleAddCustomItem} className="pt-3 border-t border-[#E5E9E6] space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#5A6561] block">
                Or Add Any Custom Packaged / World Item
              </span>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="Item name (e.g. Avocado, Sourdough, Matcha)"
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#F8F8F4] border border-[#E5E9E6] text-xs font-bold text-[#17201C] focus:outline-none focus:border-[#164B3A]"
                />
                <input
                  type="text"
                  placeholder="Pack (e.g. 250g)"
                  value={customPack}
                  onChange={e => setCustomPack(e.target.value)}
                  className="w-full sm:w-24 px-3 py-2 rounded-xl bg-[#F8F8F4] border border-[#E5E9E6] text-xs font-bold text-[#17201C] focus:outline-none focus:border-[#164B3A]"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="₹ Price"
                  value={customPrice}
                  onChange={e => setCustomPrice(e.target.value)}
                  className="w-full sm:w-20 px-3 py-2 rounded-xl bg-[#F8F8F4] border border-[#E5E9E6] text-xs font-bold text-[#17201C] focus:outline-none focus:border-[#164B3A]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#164B3A] text-white text-xs font-black hover:bg-[#0F3629] cursor-pointer shrink-0"
                >
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
