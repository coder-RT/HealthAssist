'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { MagnifyingGlassIcon, BellIcon, BuildingStorefrontIcon, BeakerIcon } from '@heroicons/react/24/outline';

// Debounce hook
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

export default function Home() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMedicineId, setLoadingMedicineId] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  
  const searchInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  
  // Debounce search query for typeahead
  const debouncedQuery = useDebounce(searchQuery, 300);

  // Fetch suggestions as user types
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (debouncedQuery.length < 2) {
        setSuggestions([]);
        setShowSuggestions(false);
        return;
      }

      setIsLoadingSuggestions(true);
      try {
        const res = await fetch(`http://localhost:4002/api/medicines/search?q=${encodeURIComponent(debouncedQuery)}&limit=8`);
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setSuggestions(data.data.medicines || []);
            setShowSuggestions(true);
            setHighlightedIndex(-1);
          }
        }
      } catch (err) {
        console.error('Suggestion fetch error:', err);
      } finally {
        setIsLoadingSuggestions(false);
      }
    };

    fetchSuggestions();
  }, [debouncedQuery]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target as Node) &&
        searchInputRef.current &&
        !searchInputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || suggestions.length === 0) {
      if (e.key === 'Enter') {
        handleSearch();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => 
          prev < suggestions.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0) {
          handleSuggestionClick(suggestions[highlightedIndex]);
        } else {
          handleSearch();
        }
        break;
      case 'Escape':
        setShowSuggestions(false);
        break;
    }
  };

  const handleSuggestionClick = async (medicine: any) => {
    setSearchQuery(medicine.name);
    setShowSuggestions(false);
    setSearchResults([medicine]);
    handleMedicineClick(medicine);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    
    setShowSuggestions(false);
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`http://localhost:4002/api/medicines/search?q=${encodeURIComponent(searchQuery)}`);
      if (!res.ok) {
        throw new Error(`Server error: ${res.status}`);
      }
      const data = await res.json();
      if (data.success) {
        setSearchResults(data.data.medicines || []);
        if (data.data.medicines?.length === 0) {
          setError('No medicines found. Try a different search term.');
        }
      } else {
        setError(data.error || 'Search failed');
      }
    } catch (err) {
      console.error('Search error:', err);
      setError('Failed to connect to server. Make sure the server is running on port 4002.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMedicineClick = async (medicine: any) => {
    setLoadingMedicineId(medicine.id);
    setError(null);
    try {
      const res = await fetch(`http://localhost:4002/api/medicines/${medicine.id}`);
      if (!res.ok) {
        throw new Error(`Server error: ${res.status}`);
      }
      const data = await res.json();
      if (data.success && data.data.medicine) {
        setSelectedMedicine(data.data.medicine);
        // Scroll to details
        setTimeout(() => {
          document.getElementById('medicine-details')?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } else {
        setError('Failed to load medicine details');
      }
    } catch (err) {
      console.error('Error fetching medicine:', err);
      setError('Failed to load medicine details. Please try again.');
    } finally {
      setLoadingMedicineId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-lg border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-lg">H</span>
            </div>
            <span className="font-semibold text-xl text-slate-800">HealthAssist</span>
          </div>
          <nav className="flex items-center gap-4">
            <a href="#" className="text-slate-600 hover:text-blue-600 transition">Dashboard</a>
            <a href="#" className="text-slate-600 hover:text-blue-600 transition">Reminders</a>
            <a href="#" className="text-slate-600 hover:text-blue-600 transition">Clinics</a>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-bold text-slate-800 mb-4">
            Your Health Companion
          </h1>
          <p className="text-lg text-slate-600 mb-8 max-w-2xl mx-auto">
            Get medicine information, set reminders, and connect with nearby clinics — all through WhatsApp.
          </p>

          {/* Search Box with Typeahead */}
          <div className="max-w-xl mx-auto">
            <div className="relative">
              <MagnifyingGlassIcon className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 z-10" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                placeholder="Search for a medicine..."
                className="w-full pl-12 pr-32 py-4 rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-200/50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-800 placeholder:text-slate-400"
                autoComplete="off"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
                {isLoadingSuggestions && (
                  <div className="animate-spin w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full"></div>
                )}
                <button
                  onClick={handleSearch}
                  disabled={isLoading}
                  className="px-6 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-medium hover:from-blue-600 hover:to-indigo-700 transition disabled:opacity-50"
                >
                  {isLoading ? 'Searching...' : 'Search'}
                </button>
              </div>

              {/* Typeahead Suggestions Dropdown */}
              {showSuggestions && suggestions.length > 0 && (
                <div
                  ref={suggestionsRef}
                  className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl border border-slate-200 shadow-xl z-50 max-h-[400px] overflow-y-auto"
                >
                  {suggestions.map((medicine, index) => (
                    <div
                      key={medicine.id}
                      onClick={() => handleSuggestionClick(medicine)}
                      className={`px-4 py-3 cursor-pointer border-b border-slate-100 last:border-b-0 transition ${
                        index === highlightedIndex
                          ? 'bg-blue-50'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {/* Thumbnail */}
                        <div className="w-10 h-10 flex-shrink-0 rounded-lg overflow-hidden bg-slate-100">
                          {medicine.imageUrl ? (
                            <img 
                              src={medicine.imageUrl} 
                              alt={medicine.name}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400">
                              <BeakerIcon className="w-5 h-5" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-slate-800 truncate">
                            {medicine.name}
                          </p>
                          <p className="text-sm text-slate-500 truncate">
                            {medicine.marketer || medicine.saltComposition || 'Medicine'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 ml-3">
                          {medicine.price ? (
                            <span className="text-sm font-semibold text-blue-600">₹{medicine.price}</span>
                          ) : null}
                          {medicine.prescriptionRequired && (
                            <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full">Rx</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="px-4 py-2 bg-slate-50 text-xs text-slate-500 rounded-b-xl">
                    Press ↑↓ to navigate, Enter to select, Esc to close
                  </div>
                </div>
              )}
            </div>
            
            {/* Error Display */}
            {error && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                {error}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Search Results */}
      {searchResults.length > 0 && (
        <section className="py-8 px-4">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-xl font-semibold text-slate-800 mb-4">
              Search Results ({searchResults.length})
            </h2>
            <div className="grid gap-3">
              {searchResults.map((medicine) => (
                <div
                  key={medicine.id}
                  onClick={() => handleMedicineClick(medicine)}
                  className={`bg-white rounded-xl p-4 border transition cursor-pointer ${
                    loadingMedicineId === medicine.id 
                      ? 'border-blue-400 bg-blue-50' 
                      : selectedMedicine?.id === medicine.id
                      ? 'border-blue-500 shadow-md'
                      : 'border-slate-200 hover:border-blue-300 hover:shadow-lg'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    {/* Thumbnail */}
                    <div className="w-14 h-14 flex-shrink-0 rounded-xl overflow-hidden bg-slate-100">
                      {medicine.imageUrl ? (
                        <img 
                          src={medicine.imageUrl} 
                          alt={medicine.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <BeakerIcon className="w-7 h-7" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-slate-800 truncate">{medicine.name}</h3>
                      <p className="text-sm text-slate-500 truncate">
                        {medicine.marketer || medicine.saltComposition || 'Click for details'}
                      </p>
                    </div>
                    <div className="text-right flex items-center gap-3">
                      {medicine.price ? (
                        <span className="text-lg font-semibold text-blue-600">₹{medicine.price}</span>
                      ) : (
                        <span className="text-sm text-slate-400">Price N/A</span>
                      )}
                      {medicine.prescriptionRequired && (
                        <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full">Rx</span>
                      )}
                      {loadingMedicineId === medicine.id && (
                        <div className="animate-spin w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full"></div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Selected Medicine Details */}
      {selectedMedicine && (
        <section id="medicine-details" className="py-8 px-4">
          <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-2xl p-6 border border-blue-200 shadow-lg ring-2 ring-blue-100">
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-start gap-4">
                  {/* Medicine Image */}
                  <div className="w-20 h-20 flex-shrink-0 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                    {selectedMedicine.imageUrl ? (
                      <img 
                        src={selectedMedicine.imageUrl} 
                        alt={selectedMedicine.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <BeakerIcon className="w-10 h-10" />
                      </div>
                    )}
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-slate-800">{selectedMedicine.name}</h2>
                    <p className="text-slate-500">{selectedMedicine.marketer || 'Manufacturer not specified'}</p>
                    {selectedMedicine.price && (
                      <p className="text-xl font-bold text-blue-600 mt-1">₹{selectedMedicine.price}</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedMedicine(null)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                {/* Basic Info */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-slate-700">Basic Information</h3>
                  {selectedMedicine.saltComposition && (
                    <p className="text-sm">
                      <span className="text-slate-500">Composition:</span>{' '}
                      <span className="text-slate-800">{selectedMedicine.saltComposition}</span>
                    </p>
                  )}
                  {selectedMedicine.storage && (
                    <p className="text-sm">
                      <span className="text-slate-500">Storage:</span>{' '}
                      <span className="text-slate-800">{selectedMedicine.storage}</span>
                    </p>
                  )}
                  <p className="text-sm">
                    <span className="text-slate-500">Prescription:</span>{' '}
                    <span className={selectedMedicine.prescriptionRequired ? 'text-orange-600' : 'text-green-600'}>
                      {selectedMedicine.prescriptionRequired ? 'Required' : 'Not Required'}
                    </span>
                  </p>
                </div>

                {/* Introduction */}
                {selectedMedicine.introduction && (
                  <div>
                    <h3 className="font-semibold text-slate-700 mb-2">About</h3>
                    <p className="text-sm text-slate-600 line-clamp-6">{selectedMedicine.introduction}</p>
                  </div>
                )}
              </div>

              {/* Disclaimer */}
              <div className="mt-6 p-4 bg-amber-50 rounded-xl border border-amber-200">
                <p className="text-xs text-amber-800">
                  ⚠️ This information is for educational purposes only and is not a substitute for professional medical advice. Please consult a qualified healthcare provider for personalized guidance.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Features */}
      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl font-bold text-center text-slate-800 mb-12">What We Offer</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {/* WhatsApp Assistant */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg transition">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-green-600" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
              </div>
              <h3 className="font-semibold text-lg text-slate-800 mb-2">WhatsApp Assistant</h3>
              <p className="text-slate-600 text-sm">
                Get medicine information, set reminders, and more — all through WhatsApp. Just message us!
              </p>
            </div>

            {/* Medicine Reminders */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg transition">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mb-4">
                <BellIcon className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="font-semibold text-lg text-slate-800 mb-2">Medicine Reminders</h3>
              <p className="text-slate-600 text-sm">
                Never miss a dose. Set personalized reminders and get notified on WhatsApp at the right time.
              </p>
            </div>

            {/* Nearby Clinics */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg transition">
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mb-4">
                <BuildingStorefrontIcon className="w-6 h-6 text-purple-600" />
              </div>
              <h3 className="font-semibold text-lg text-slate-800 mb-2">Nearby Clinics</h3>
              <p className="text-slate-600 text-sm">
                Find verified clinics and pharmacies near you. Request medicines and get connected quickly.
              </p>
              <span className="inline-block mt-2 text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded">Coming Soon</span>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-4 bg-gradient-to-r from-blue-500 to-indigo-600">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Start on WhatsApp</h2>
          <p className="text-blue-100 mb-8">
            Send "Hi" to our WhatsApp number to get started with your health companion.
          </p>
          <a
            href="https://wa.me/14155238886?text=Hi"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-8 py-4 bg-white text-blue-600 rounded-xl font-semibold hover:bg-blue-50 transition shadow-lg"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
            Chat on WhatsApp
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 bg-white border-t border-slate-200">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-sm text-slate-500">
            © 2024 HealthAssist. This platform provides health information only and is not a substitute for professional medical advice.
          </p>
        </div>
      </footer>
    </div>
  );
}
