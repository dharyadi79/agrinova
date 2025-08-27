'use client';

import React, { useState, useEffect } from 'react';
import { runtimeConfig } from '@/lib/config/runtime-config';
import apiClient from '@/lib/api/client';

interface ApiStatus {
  isOnline: boolean;
  responseTime: number | null;
  lastChecked: Date | null;
  error: string | null;
  apiUrl: string;
  environment: string;
}

export function ApiStatusDebug() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>({
    isOnline: false,
    responseTime: null,
    lastChecked: null,
    error: null,
    apiUrl: runtimeConfig.apiUrl,
    environment: runtimeConfig.environment
  });

  const [isChecking, setIsChecking] = useState(false);

  const checkApiStatus = async () => {
    setIsChecking(true);
    const startTime = Date.now();

    try {
      console.log('🔍 API Status Check - Starting...');
      const response = await apiClient.healthCheck();
      const endTime = Date.now();
      const responseTime = endTime - startTime;

      console.log('🔍 API Status Check - Response:', response);

      setApiStatus({
        isOnline: response.success,
        responseTime,
        lastChecked: new Date(),
        error: response.success ? null : response.message || 'Unknown error',
        apiUrl: runtimeConfig.apiUrl,
        environment: runtimeConfig.environment
      });

    } catch (error: any) {
      const endTime = Date.now();
      const responseTime = endTime - startTime;
      
      console.error('🔍 API Status Check - Error:', error);

      setApiStatus({
        isOnline: false,
        responseTime,
        lastChecked: new Date(),
        error: error.message || 'Connection failed',
        apiUrl: runtimeConfig.apiUrl,
        environment: runtimeConfig.environment
      });
    } finally {
      setIsChecking(false);
    }
  };

  // Auto check on mount and every 30 seconds
  useEffect(() => {
    checkApiStatus();
    const interval = setInterval(checkApiStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Don't show in production unless debug mode is enabled
  if (!runtimeConfig.debug && runtimeConfig.environment === 'production') {
    return null;
  }

  // Prevent hydration mismatch by not rendering on server
  if (!isMounted) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-black/90 text-white p-4 rounded-lg shadow-lg border max-w-sm">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-bold">🔧 API Status Debug</h3>
        <button
          onClick={checkApiStatus}
          disabled={isChecking}
          className="text-xs bg-blue-600 hover:bg-blue-700 px-2 py-1 rounded disabled:opacity-50"
        >
          {isChecking ? '⏳' : '🔄'}
        </button>
      </div>
      
      <div className="space-y-1 text-xs">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${apiStatus.isOnline ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="font-medium">
            {apiStatus.isOnline ? 'Online' : 'Offline'}
          </span>
        </div>
        
        <div>
          <strong>Environment:</strong> {apiStatus.environment}
        </div>
        
        <div>
          <strong>API URL:</strong> 
          <div className="text-blue-400 break-all">{apiStatus.apiUrl}</div>
        </div>
        
        {apiStatus.responseTime && (
          <div>
            <strong>Response Time:</strong> {apiStatus.responseTime}ms
          </div>
        )}
        
        {apiStatus.error && (
          <div>
            <strong>Error:</strong> 
            <div className="text-red-400">{apiStatus.error}</div>
          </div>
        )}
        
        {apiStatus.lastChecked && (
          <div>
            <strong>Last Checked:</strong> {apiStatus.lastChecked.toLocaleTimeString()}
          </div>
        )}
        
        <div className="mt-2 pt-2 border-t border-gray-600">
          <div className="text-yellow-400">
            <strong>Debug Info:</strong>
          </div>
          <div>Hostname: {window.location.hostname}</div>
          <div>Protocol: {window.location.protocol}</div>
        </div>
      </div>
    </div>
  );
}