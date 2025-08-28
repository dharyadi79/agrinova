'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthDebugPanel } from '@/components/debug/auth-debug';
import { authService } from '@/lib/auth/auth-service';
import { useAuth } from '@/hooks/use-auth';

export default function AuthDebugPage() {
  const [email, setEmail] = useState('mandor-divisi-a@agrinova.com');
  const [password, setPassword] = useState('password123');
  const [isLoading, setIsLoading] = useState(false);
  const [loginResult, setLoginResult] = useState<any>(null);
  const { login } = useAuth();

  const handleQuickLogin = async () => {
    setIsLoading(true);
    setLoginResult(null);
    
    try {
      const result = await authService.login({
        email,
        password,
        rememberMe: false
      });
      
      setLoginResult(result);
      
      if (result.success && result.data) {
        login(result.data);
      }
    } catch (error) {
      setLoginResult({ success: false, message: 'Error: ' + error });
    } finally {
      setIsLoading(false);
    }
  };

  const mockCredentials = authService.getMockCredentials();
  const mandorCredentials = mockCredentials.filter(cred => cred.role === 'mandor');

  return (
    <div className="container mx-auto p-6 space-y-6">
      <h1 className="text-3xl font-bold">Authentication Debug Page</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Quick Login Test</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            
            <Button 
              onClick={handleQuickLogin} 
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? 'Logging in...' : 'Test Login'}
            </Button>
            
            {loginResult && (
              <div className="mt-4">
                <h4 className="font-medium">Login Result:</h4>
                <pre className="bg-muted p-3 rounded text-xs overflow-auto max-h-40">
                  {JSON.stringify(loginResult, null, 2)}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>Available Mandor Credentials</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mandorCredentials.map((cred, index) => (
                <div key={index} className="p-3 border rounded">
                  <div className="text-sm">
                    <div><strong>Name:</strong> {cred.name}</div>
                    <div><strong>Email:</strong> {cred.email}</div>
                    <div><strong>Role:</strong> {cred.role}</div>
                    <div><strong>Company:</strong> {cred.company}</div>
                    <div><strong>Estate:</strong> {cred.estate}</div>
                    <div><strong>Division:</strong> {cred.divisi}</div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => {
                      setEmail(cred.email);
                      setPassword(cred.password);
                    }}
                  >
                    Use This Credential
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
      
      <AuthDebugPanel />
    </div>
  );
}