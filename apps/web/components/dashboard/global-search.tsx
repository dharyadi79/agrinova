'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Search, 
  X, 
  Building, 
  Users, 
  MapPin, 
  Grid3x3, 
  Square,
  UserCheck,
  Crown,
  Globe,
  Shield,
  ChevronRight,
  Filter,
  Clock,
  Calendar,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Company, Estate, Divisi, Block, UserRole } from '@/types/auth';

export type SearchEntityType = 'user' | 'company' | 'estate' | 'divisi' | 'block' | 'all';

export interface SearchResult {
  id: string;
  type: SearchEntityType;
  title: string;
  subtitle: string;
  description?: string;
  metadata: {
    status?: string;
    role?: UserRole;
    companyName?: string;
    estateName?: string;
    divisiName?: string;
    createdAt?: Date;
    lastActivity?: Date;
  };
  matches: string[]; // Fields that matched the search query
  score: number; // Relevance score
}

interface GlobalSearchProps {
  onSearchResults?: (results: SearchResult[]) => void;
  onEntitySelect?: (result: SearchResult) => void;
  placeholder?: string;
  className?: string;
  maxResults?: number;
}

export function GlobalSearch({ 
  onSearchResults, 
  onEntitySelect, 
  placeholder = "Search users, companies, estates, divisions, blocks...",
  className = "",
  maxResults = 50 
}: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedFilters, setSelectedFilters] = useState<SearchEntityType[]>(['all']);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [showResults, setShowResults] = useState(false);
  
  const searchInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  
  // Mock data for demonstration - in real app this would come from API
  const mockUsers: User[] = [
    {
      id: 'user_1',
      email: 'budi.santoso@agrinova.com',
      name: 'Budi Santoso',
      role: 'area_manager',
      company: 'PT Agrinova Sentosa',
      companyId: 'agrinova_1',
      employeeId: 'AM001',
      status: 'active',
      permissions: [],
      createdAt: new Date('2024-01-01'),
      assignedCompanies: ['agrinova_1', 'sawit_makmur_1'],
      assignedCompanyNames: ['PT Agrinova Sentosa', 'PT Sawit Makmur']
    },
    {
      id: 'user_2',
      email: 'siti.rahayu@sawit.com',
      name: 'Siti Rahayu',
      role: 'manager',
      company: 'PT Sawit Makmur',
      companyId: 'sawit_makmur_1',
      employeeId: 'MGR001',
      status: 'active',
      permissions: [],
      createdAt: new Date('2024-01-05'),
    },
    {
      id: 'user_3',
      email: 'ahmad.wijaya@palmindo.com',
      name: 'Ahmad Wijaya',
      role: 'asisten',
      company: 'PT Palmindo Sejahtera',
      companyId: 'palmindo_1',
      employeeId: 'AST001',
      status: 'inactive',
      permissions: [],
      createdAt: new Date('2024-01-10'),
    }
  ];

  const mockCompanies: Company[] = [
    {
      id: 'agrinova_1',
      code: 'AGR001',
      name: 'PT Agrinova Sentosa',
      description: 'Perusahaan perkebunan kelapa sawit terdepan di Indonesia',
      isActive: true,
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    },
    {
      id: 'sawit_makmur_1',
      code: 'SAW001',
      name: 'PT Sawit Makmur',
      description: 'Perusahaan perkebunan kelapa sawit regional Sumatera',
      isActive: true,
      createdAt: new Date('2024-01-02'),
      updatedAt: new Date('2024-01-02'),
    }
  ];

  const mockEstates: Estate[] = [
    {
      id: 'estate_1',
      companyId: 'agrinova_1',
      code: 'SJ001',
      name: 'Estate Sawit Jaya',
      description: 'Estate utama dengan luas 5000 hektar',
      location: 'Riau, Indonesia',
      area: 5000,
      isActive: true,
      createdAt: new Date('2024-01-05'),
      updatedAt: new Date('2024-01-05'),
    }
  ];

  // Search algorithm with fuzzy matching and scoring
  const performSearch = (searchQuery: string, filters: SearchEntityType[]): SearchResult[] => {
    if (!searchQuery.trim()) return [];
    
    const query = searchQuery.toLowerCase();
    const results: SearchResult[] = [];
    
    const shouldSearchType = (type: SearchEntityType) => 
      filters.includes('all') || filters.includes(type);
    
    // Search users
    if (shouldSearchType('user')) {
      mockUsers.forEach(user => {
        const matches: string[] = [];
        let score = 0;
        
        // Name matching (highest priority)
        if (user.name.toLowerCase().includes(query)) {
          matches.push('name');
          score += user.name.toLowerCase().indexOf(query) === 0 ? 100 : 80;
        }
        
        // Email matching
        if (user.email.toLowerCase().includes(query)) {
          matches.push('email');
          score += 70;
        }
        
        // Employee ID matching
        if (user.employeeId?.toLowerCase().includes(query)) {
          matches.push('employeeId');
          score += 90;
        }
        
        // Company matching
        if (user.company?.toLowerCase().includes(query)) {
          matches.push('company');
          score += 50;
        }
        
        // Role matching
        if (user.role.toLowerCase().includes(query)) {
          matches.push('role');
          score += 40;
        }
        
        if (matches.length > 0) {
          results.push({
            id: user.id,
            type: 'user',
            title: user.name,
            subtitle: `${user.employeeId} • ${user.email}`,
            description: `${user.role} at ${user.company}`,
            metadata: {
              status: user.status,
              role: user.role,
              companyName: user.company,
              createdAt: user.createdAt,
            },
            matches,
            score
          });
        }
      });
    }
    
    // Search companies
    if (shouldSearchType('company')) {
      mockCompanies.forEach(company => {
        const matches: string[] = [];
        let score = 0;
        
        if (company.name.toLowerCase().includes(query)) {
          matches.push('name');
          score += company.name.toLowerCase().indexOf(query) === 0 ? 100 : 80;
        }
        
        if (company.code.toLowerCase().includes(query)) {
          matches.push('code');
          score += 90;
        }
        
        if (company.description?.toLowerCase().includes(query)) {
          matches.push('description');
          score += 30;
        }
        
        if (matches.length > 0) {
          results.push({
            id: company.id,
            type: 'company',
            title: company.name,
            subtitle: company.code,
            description: company.description,
            metadata: {
              status: company.isActive ? 'active' : 'inactive',
              createdAt: company.createdAt,
            },
            matches,
            score
          });
        }
      });
    }
    
    // Search estates
    if (shouldSearchType('estate')) {
      mockEstates.forEach(estate => {
        const matches: string[] = [];
        let score = 0;
        
        if (estate.name.toLowerCase().includes(query)) {
          matches.push('name');
          score += estate.name.toLowerCase().indexOf(query) === 0 ? 100 : 80;
        }
        
        if (estate.code.toLowerCase().includes(query)) {
          matches.push('code');
          score += 90;
        }
        
        if (estate.location?.toLowerCase().includes(query)) {
          matches.push('location');
          score += 50;
        }
        
        if (matches.length > 0) {
          const company = mockCompanies.find(c => c.id === estate.companyId);
          results.push({
            id: estate.id,
            type: 'estate',
            title: estate.name,
            subtitle: `${estate.code} • ${estate.location}`,
            description: `Estate under ${company?.name}`,
            metadata: {
              status: estate.isActive ? 'active' : 'inactive',
              companyName: company?.name,
              createdAt: estate.createdAt,
            },
            matches,
            score
          });
        }
      });
    }
    
    // Sort by score and limit results
    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults);
  };
  
  // Debounced search
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (query.trim()) {
        setIsSearching(true);
        const searchResults = performSearch(query, selectedFilters);
        setResults(searchResults);
        setShowResults(true);
        onSearchResults?.(searchResults);
        setIsSearching(false);
      } else {
        setResults([]);
        setShowResults(false);
        onSearchResults?.([]);
      }
    }, 300);
    
    return () => clearTimeout(timeoutId);
  }, [query, selectedFilters, onSearchResults]);
  
  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!showResults) return;
      
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => 
            prev < results.length - 1 ? prev + 1 : prev
          );
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => prev > 0 ? prev - 1 : -1);
          break;
        case 'Enter':
          e.preventDefault();
          if (selectedIndex >= 0 && results[selectedIndex]) {
            handleResultSelect(results[selectedIndex]);
          }
          break;
        case 'Escape':
          setShowResults(false);
          setSelectedIndex(-1);
          searchInputRef.current?.blur();
          break;
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showResults, results, selectedIndex]);
  
  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (resultsRef.current && !resultsRef.current.contains(event.target as Node)) {
        setShowResults(false);
        setSelectedIndex(-1);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  const handleResultSelect = (result: SearchResult) => {
    onEntitySelect?.(result);
    setShowResults(false);
    setSelectedIndex(-1);
    setQuery('');
  };
  
  const handleFilterToggle = (filter: SearchEntityType) => {
    if (filter === 'all') {
      setSelectedFilters(['all']);
    } else {
      const newFilters = selectedFilters.includes('all')
        ? [filter]
        : selectedFilters.includes(filter)
        ? selectedFilters.filter(f => f !== filter)
        : [...selectedFilters.filter(f => f !== 'all'), filter];
      
      setSelectedFilters(newFilters.length === 0 ? ['all'] : newFilters);
    }
  };
  
  const getEntityIcon = (type: SearchEntityType) => {
    switch (type) {
      case 'user': return Users;
      case 'company': return Building;
      case 'estate': return MapPin;
      case 'divisi': return Grid3x3;
      case 'block': return Square;
      default: return Search;
    }
  };
  
  const getEntityColor = (type: SearchEntityType) => {
    switch (type) {
      case 'user': return 'text-blue-600 bg-blue-100';
      case 'company': return 'text-green-600 bg-green-100';
      case 'estate': return 'text-purple-600 bg-purple-100';
      case 'divisi': return 'text-orange-600 bg-orange-100';
      case 'block': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };
  
  const getRoleIcon = (role: UserRole) => {
    switch (role) {
      case 'super_admin': return Crown;
      case 'company_admin': return Building;
      case 'area_manager': return Globe;
      case 'manager': return MapPin;
      case 'asisten': return UserCheck;
      case 'mandor': return Users;
      case 'satpam': return Shield;
      default: return Users;
    }
  };
  
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active': return CheckCircle;
      case 'inactive': return XCircle;
      case 'suspended': return AlertCircle;
      default: return Clock;
    }
  };
  
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'text-green-600';
      case 'inactive': return 'text-gray-600';
      case 'suspended': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  return (
    <div className={`relative ${className}`}>
      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          ref={searchInputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => query && setShowResults(true)}
          placeholder={placeholder}
          className="pl-10 pr-20"
        />
        
        {/* Filter Toggle & Clear Button */}
        <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center space-x-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setShowFilters(!showFilters)}
            className="h-6 w-6 p-0"
          >
            <Filter className="h-3 w-3" />
          </Button>
          {query && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setQuery('');
                setShowResults(false);
                setSelectedIndex(-1);
              }}
              className="h-6 w-6 p-0"
            >
              <X className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>
      
      {/* Filter Pills */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-2 flex flex-wrap gap-2"
          >
            {(['all', 'user', 'company', 'estate', 'divisi', 'block'] as SearchEntityType[]).map(filter => (
              <button
                key={filter}
                onClick={() => handleFilterToggle(filter)}
                className={`px-2 py-1 text-xs rounded-full border transition-colors ${
                  selectedFilters.includes(filter)
                    ? 'bg-blue-100 text-blue-800 border-blue-200'
                    : 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'
                }`}
              >
                {filter === 'all' ? 'All' : filter.charAt(0).toUpperCase() + filter.slice(1)}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Search Results */}
      <AnimatePresence>
        {showResults && (
          <motion.div
            ref={resultsRef}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-full mt-2 w-full bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-96 overflow-y-auto"
          >
            {isSearching ? (
              <div className="p-4 text-center">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-sm text-gray-600 mt-2">Searching...</p>
              </div>
            ) : results.length > 0 ? (
              <div className="py-2">
                {results.map((result, index) => {
                  const EntityIcon = getEntityIcon(result.type);
                  const isSelected = index === selectedIndex;
                  
                  return (
                    <motion.div
                      key={result.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className={`px-4 py-3 cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-50' : 'hover:bg-gray-50'
                      }`}
                      onClick={() => handleResultSelect(result)}
                    >
                      <div className="flex items-center space-x-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${getEntityColor(result.type)}`}>
                          <EntityIcon className="h-4 w-4" />
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2">
                            <p className="text-sm font-medium text-gray-900 truncate">
                              {result.title}
                            </p>
                            
                            {result.type === 'user' && result.metadata.role && (
                              <div className={`w-4 h-4 ${getEntityColor('user')}`}>
                                {React.createElement(getRoleIcon(result.metadata.role), {
                                  className: "h-3 w-3"
                                })}
                              </div>
                            )}
                            
                            {result.metadata.status && (
                              <div className={getStatusColor(result.metadata.status)}>
                                {React.createElement(getStatusIcon(result.metadata.status), {
                                  className: "h-3 w-3"
                                })}
                              </div>
                            )}
                          </div>
                          
                          <p className="text-xs text-gray-600 truncate">
                            {result.subtitle}
                          </p>
                          
                          {result.description && (
                            <p className="text-xs text-gray-500 truncate">
                              {result.description}
                            </p>
                          )}
                          
                          {/* Matched Fields */}
                          <div className="flex items-center space-x-1 mt-1">
                            {result.matches.map(match => (
                              <Badge key={match} variant="secondary" className="text-xs px-1 py-0">
                                {match}
                              </Badge>
                            ))}
                          </div>
                        </div>
                        
                        <ChevronRight className="h-4 w-4 text-gray-400" />
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 text-center">
                <Search className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-600">
                  No results found for "{query}"
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Try different keywords or adjust filters
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}