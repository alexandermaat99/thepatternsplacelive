'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
// Price range will use Input fields instead of Slider
import { Filter, X, ChevronDown, Info } from 'lucide-react';
import Link from 'next/link';
import { DIFFICULTY_LEVELS } from '@/lib/constants';
import type { Category } from '@/lib/types/categories';
import { MarketplaceSearch } from './marketplace-search';

interface MarketplaceFiltersProps {
  categories: Category[];
  minPrice: number;
  maxPrice: number;
  hasFilters?: boolean;
  productsCount?: number;
}

export function MarketplaceFilters({
  categories,
  minPrice,
  maxPrice,
  hasFilters = false,
  productsCount = 0,
}: MarketplaceFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Parse current filter values from URL (applied filters)
  const appliedCategories = searchParams.get('categories')?.split(',').filter(Boolean) || [];
  const appliedDifficulties = searchParams.get('difficulty')?.split(',').filter(Boolean) || [];
  const appliedPriceMin = searchParams.get('minPrice')
    ? Number(searchParams.get('minPrice'))
    : minPrice;
  const appliedPriceMax = searchParams.get('maxPrice')
    ? Number(searchParams.get('maxPrice'))
    : maxPrice;
  const appliedSort = searchParams.get('sort') || 'popular';

  // Local state for pending filters (not yet applied)
  const [isOpen, setIsOpen] = useState(false);
  const [localCategories, setLocalCategories] = useState<string[]>(appliedCategories);
  const [localDifficulties, setLocalDifficulties] = useState<string[]>(appliedDifficulties);
  const [localPriceRange, setLocalPriceRange] = useState<number[]>([
    appliedPriceMin,
    appliedPriceMax,
  ]);
  const [localSort, setLocalSort] = useState<string>(appliedSort);

  // Track previous applied values to avoid unnecessary updates
  const prevAppliedRef = useRef({
    categories: JSON.stringify([...appliedCategories].sort()),
    difficulties: JSON.stringify([...appliedDifficulties].sort()),
    priceMin: appliedPriceMin,
    priceMax: appliedPriceMax,
    sort: appliedSort,
    freeOnly: appliedCategories.includes('free'),
  });

  // Sync local state when URL changes (e.g., back button, clear filters)
  useEffect(() => {
    const currentCategories = JSON.stringify([...appliedCategories].sort());
    const currentDifficulties = JSON.stringify([...appliedDifficulties].sort());

    // Only update if values actually changed
    if (prevAppliedRef.current.categories !== currentCategories) {
      setLocalCategories(appliedCategories);
      prevAppliedRef.current.categories = currentCategories;
    }

    if (prevAppliedRef.current.difficulties !== currentDifficulties) {
      setLocalDifficulties(appliedDifficulties);
      prevAppliedRef.current.difficulties = currentDifficulties;
    }

    if (
      prevAppliedRef.current.priceMin !== appliedPriceMin ||
      prevAppliedRef.current.priceMax !== appliedPriceMax
    ) {
      setLocalPriceRange([appliedPriceMin, appliedPriceMax]);
      prevAppliedRef.current.priceMin = appliedPriceMin;
      prevAppliedRef.current.priceMax = appliedPriceMax;
    }

    if (prevAppliedRef.current.sort !== appliedSort) {
      setLocalSort(appliedSort);
      prevAppliedRef.current.sort = appliedSort;
    }

    // Update localCategories if "free" was added/removed from applied categories
    const currentFreeOnly = appliedCategories.includes('free');
    if (prevAppliedRef.current.freeOnly !== currentFreeOnly) {
      if (currentFreeOnly && !localCategories.includes('free')) {
        setLocalCategories(prev => [...prev, 'free']);
      } else if (!currentFreeOnly && localCategories.includes('free')) {
        setLocalCategories(prev => prev.filter(c => c !== 'free'));
      }
      prevAppliedRef.current.freeOnly = currentFreeOnly;
    }
  }, [
    appliedCategories,
    appliedDifficulties,
    appliedPriceMin,
    appliedPriceMax,
    appliedSort,
    localCategories,
  ]);

  // Check if there are pending changes
  const hasPendingChanges =
    JSON.stringify(localCategories.sort()) !== JSON.stringify(appliedCategories.sort()) ||
    JSON.stringify(localDifficulties.sort()) !== JSON.stringify(appliedDifficulties.sort()) ||
    localPriceRange[0] !== appliedPriceMin ||
    localPriceRange[1] !== appliedPriceMax ||
    localSort !== appliedSort;

  const applyFilters = () => {
    const params = new URLSearchParams(searchParams.toString());

    // Apply categories
    if (localCategories.length > 0) {
      params.set('categories', localCategories.join(','));
    } else {
      params.delete('categories');
    }

    // Apply difficulties
    if (localDifficulties.length > 0) {
      params.set('difficulty', localDifficulties.join(','));
    } else {
      params.delete('difficulty');
    }

    // Apply price range
    if (localPriceRange[0] !== minPrice) {
      params.set('minPrice', localPriceRange[0].toString());
    } else {
      params.delete('minPrice');
    }

    if (localPriceRange[1] !== maxPrice) {
      params.set('maxPrice', localPriceRange[1].toString());
    } else {
      params.delete('maxPrice');
    }

    // Apply sort
    if (localSort !== 'popular') {
      params.set('sort', localSort);
    } else {
      params.delete('sort');
    }

    // Free filter is now handled via categories, so just ensure categories are set correctly
    if (localCategories.length > 0) {
      params.set('categories', localCategories.join(','));
    } else {
      params.delete('categories');
    }

    // Remove old free parameter if it exists
    params.delete('free');

    params.delete('page');
    const queryString = params.toString();
    router.push(queryString ? `/marketplace?${queryString}` : '/marketplace', { scroll: false });
  };

  const handleCategoryToggle = (categorySlug: string) => {
    setLocalCategories(prev =>
      prev.includes(categorySlug) ? prev.filter(c => c !== categorySlug) : [...prev, categorySlug]
    );
  };

  const handleDifficultyToggle = (difficulty: string) => {
    setLocalDifficulties(prev =>
      prev.includes(difficulty) ? prev.filter(d => d !== difficulty) : [...prev, difficulty]
    );
  };

  const handlePriceRangeChange = (index: number, value: number) => {
    setLocalPriceRange(prev => {
      const newRange = [...prev];
      newRange[index] = Math.max(
        minPrice,
        Math.min(maxPrice, value || (index === 0 ? minPrice : maxPrice))
      );
      return newRange;
    });
  };

  const handleSortChange = (sort: string) => {
    setLocalSort(sort);
    // Sort can be applied immediately since it's a single selection
    const params = new URLSearchParams(searchParams.toString());
    if (sort !== 'popular') {
      params.set('sort', sort);
    } else {
      params.delete('sort');
    }
    params.delete('page');
    router.push(`/marketplace?${params.toString()}`, { scroll: false });
  };

  const handleClearFilters = () => {
    // Reset local state to defaults
    setLocalCategories([]);
    setLocalDifficulties([]);
    setLocalPriceRange([minPrice, maxPrice]);
    setLocalSort('popular');

    // Clear URL filters
    const params = new URLSearchParams();
    const searchQuery = searchParams.get('q');
    if (searchQuery) {
      params.set('q', searchQuery);
    }
    router.push(`/marketplace?${params.toString()}`, { scroll: false });
  };

  const hasActiveFilters =
    appliedCategories.length > 0 ||
    appliedDifficulties.length > 0 ||
    appliedPriceMin !== minPrice ||
    appliedPriceMax !== maxPrice ||
    appliedSort !== 'popular';

  return (
    <div className="space-y-4 lg:space-y-0">
      {/* Mobile: search always visible, filters behind their own button */}
      <div className="space-y-2 lg:hidden">
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <MarketplaceSearch />
          </div>
          <Button
            variant="outline"
            onClick={() => setIsOpen(!isOpen)}
            className="h-10 flex-shrink-0 gap-1.5 px-3"
            aria-expanded={isOpen}
            aria-label="Filters"
          >
            <Filter className="h-4 w-4" />
            Filters
            {(hasActiveFilters || hasPendingChanges) && (
              <Badge variant={hasPendingChanges ? 'default' : 'secondary'} className="ml-0.5 px-1.5">
                {appliedCategories.length +
                  appliedDifficulties.length +
                  (appliedPriceMin !== minPrice || appliedPriceMax !== maxPrice ? 1 : 0) +
                  (appliedSort !== 'popular' ? 1 : 0)}
                {hasPendingChanges && '+'}
              </Badge>
            )}
            <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </Button>
        </div>
        {hasFilters && productsCount > 0 && (
          <p className="text-sm text-muted-foreground">
            {productsCount} {productsCount === 1 ? 'pattern' : 'patterns'} found
          </p>
        )}
      </div>

      {/* Filter panel */}
      <div
        className={`border rounded-lg bg-card overflow-hidden transition-all duration-300 ease-in-out lg:transition-none ${
          isOpen
            ? 'max-h-[5000px] opacity-100 mt-4 p-6 border'
            : 'max-h-0 opacity-0 mt-0 p-0 border-0'
        } lg:max-h-none lg:opacity-100 lg:mt-0 lg:p-6 lg:border lg:block`}
      >
        {/* Search Bar (desktop; on mobile it sits above the Filters button) */}
        <div className="hidden space-y-2 lg:mb-6 lg:block">
          <Label className="text-base font-semibold">Search</Label>
          <MarketplaceSearch />
          <p className="text-sm text-muted-foreground">search by pattern, creator, or category</p>
          {/* Results Count - Only show when filtering or searching */}
          {hasFilters && productsCount > 0 && (
            <p className="text-sm text-muted-foreground pt-1">
              {productsCount} {productsCount === 1 ? 'pattern' : 'patterns'} found
            </p>
          )}
        </div>

        <div className="space-y-6 lg:border-t lg:pt-6">
          {/* Sort */}
          <div>
            <Label className="text-base font-semibold mb-3 block">Sort by</Label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full justify-between">
                  {localSort === 'popular' && 'Popular'}
                  {localSort === 'newest' && 'Newest first'}
                  {localSort === 'oldest' && 'Oldest first'}
                  {localSort === 'price-low' && 'Price: Low to High'}
                  {localSort === 'price-high' && 'Price: High to Low'}
                  {localSort === 'title-asc' && 'Title: A to Z'}
                  {localSort === 'title-desc' && 'Title: Z to A'}
                  <ChevronDown className="h-4 w-4 ml-2" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-full">
                <DropdownMenuItem onClick={() => handleSortChange('popular')}>
                  Popular
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSortChange('newest')}>
                  Newest first
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSortChange('oldest')}>
                  Oldest first
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSortChange('price-low')}>
                  Price: Low to High
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSortChange('price-high')}>
                  Price: High to Low
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSortChange('title-asc')}>
                  Title: A to Z
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSortChange('title-desc')}>
                  Title: Z to A
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Price Range */}
          <div>
            <Label className="text-base font-semibold mb-3 block">Price Range</Label>
            <div className="flex gap-2">
              <div className="flex-1">
                <Label htmlFor="min-price" className="text-sm text-muted-foreground">
                  Min ($)
                </Label>
                <Input
                  id="min-price"
                  type="number"
                  min={minPrice}
                  max={maxPrice}
                  value={localPriceRange[0]}
                  onChange={e => {
                    handlePriceRangeChange(0, Number(e.target.value) || minPrice);
                  }}
                  className="mt-1"
                  placeholder={`$${minPrice}`}
                />
              </div>
              <div className="flex-1">
                <Label htmlFor="max-price" className="text-sm text-muted-foreground">
                  Max ($)
                </Label>
                <Input
                  id="max-price"
                  type="number"
                  min={minPrice}
                  max={maxPrice}
                  value={localPriceRange[1]}
                  onChange={e => {
                    handlePriceRangeChange(1, Number(e.target.value) || maxPrice);
                  }}
                  className="mt-1"
                  placeholder={`$${maxPrice}`}
                />
              </div>
            </div>
          </div>

          {/* Categories */}
          {categories.length > 0 && (
            <div>
              <Label className="text-base font-semibold mb-3 block">Categories</Label>
              <div className="flex flex-wrap gap-2">
                {/* Sort categories: applied (filtered) ones first, then unselected */}
                {[...categories]
                  .sort((a, b) => {
                    const aApplied = appliedCategories.includes(a.slug);
                    const bApplied = appliedCategories.includes(b.slug);
                    if (aApplied && !bApplied) return -1;
                    if (!aApplied && bApplied) return 1;
                    return 0; // Keep original order within each group
                  })
                  .map(category => {
                    const isSelected = localCategories.includes(category.slug);
                    return (
                      <button
                        key={category.id}
                        onClick={() => handleCategoryToggle(category.slug)}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                          isSelected
                            ? 'bg-[#E8A598] text-white border-2 border-[#E8A598] shadow-md hover:bg-[#d99184] hover:shadow-lg hover:scale-105'
                            : 'bg-background border-2 border-muted-foreground/30 text-foreground hover:border-[#E8A598] hover:text-[#E8A598] hover:bg-[#E8A598]/10 hover:scale-105 hover:shadow-sm'
                        }`}
                      >
                        {category.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Difficulty */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Label className="text-base font-semibold">Difficulty</Label>
              <Link
                href="/marketplace/difficulty-levels"
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Learn about difficulty levels"
              >
                <Info className="h-4 w-4" />
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {DIFFICULTY_LEVELS.map(level => {
                const isSelected = localDifficulties.includes(level.value);
                return (
                  <button
                    key={level.value}
                    onClick={() => handleDifficultyToggle(level.value)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 border-2 ${
                      isSelected
                        ? 'shadow-md hover:shadow-lg hover:scale-105'
                        : 'hover:scale-105 hover:shadow-sm'
                    }`}
                    style={
                      isSelected
                        ? {
                            backgroundColor: level.color,
                            color: level.textColor,
                            borderColor: level.color,
                          }
                        : {
                            backgroundColor: 'var(--background)',
                            color: 'var(--foreground)',
                            borderColor: 'hsl(var(--muted-foreground) / 0.3)',
                          }
                    }
                    onMouseEnter={e => {
                      if (!isSelected) {
                        e.currentTarget.style.borderColor = level.color;
                        e.currentTarget.style.color = level.color;
                        e.currentTarget.style.backgroundColor = `${level.color}15`;
                      }
                    }}
                    onMouseLeave={e => {
                      if (!isSelected) {
                        e.currentTarget.style.borderColor = 'hsl(var(--muted-foreground) / 0.3)';
                        e.currentTarget.style.color = 'var(--foreground)';
                        e.currentTarget.style.backgroundColor = 'var(--background)';
                      }
                    }}
                  >
                    {level.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Apply Filters Button */}
          <div className="pt-4 border-t space-y-2">
            <Button onClick={applyFilters} className="w-full" disabled={!hasPendingChanges}>
              Apply Filters
            </Button>
            {hasActiveFilters && (
              <Button variant="outline" onClick={handleClearFilters} className="w-full">
                <X className="h-4 w-4 mr-2" />
                Clear All Filters
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
