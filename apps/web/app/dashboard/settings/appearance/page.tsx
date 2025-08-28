'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Palette,
  Sun,
  Moon,
  Monitor,
  Type,
  Layout,
  Circle,
  RotateCcw,
  Download,
  Upload,
  Eye,
  Settings2,
  Zap,
  Accessibility,
  Smartphone,
  MoreHorizontal,
  Check,
  ChevronRight,
} from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useAppearance, ThemePreview } from '@/components/providers/theme-provider';
import {
  THEME_CONFIGS,
  FONT_SIZE_CONFIG,
  DENSITY_CONFIG,
  BORDER_RADIUS_CONFIG,
  type ColorScheme,
  type ThemeMode,
} from '@/lib/theme/theme-config';

export default function AppearancePage() {
  const {
    settings,
    setThemeMode,
    setColorScheme,
    setFontSize,
    setDensity,
    setBorderRadius,
    setReducedMotion,
    setSidebarBehavior,
    setAnimations,
    setCompactMode,
    updateSettings,
    resetToDefaults,
    exportSettings,
    importSettings,
    currentTheme,
    currentColorScheme,
    isLoading,
  } = useAppearance();

  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [importText, setImportText] = useState('');

  const handleImport = () => {
    const success = importSettings(importText);
    if (success) {
      setImportDialogOpen(false);
      setImportText('');
    }
  };

  const handleExport = () => {
    const settingsJson = exportSettings();
    navigator.clipboard.writeText(settingsJson);
    setExportDialogOpen(false);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Appearance</h1>
          <p className="text-muted-foreground mt-2">
            Customize the look and feel of your AgrInova dashboard
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Dialog open={exportDialogOpen} onOpenChange={setExportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Export Settings</DialogTitle>
                <DialogDescription>
                  Your appearance settings have been copied to clipboard
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button onClick={handleExport}>Copy to Clipboard</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <Upload className="h-4 w-4 mr-2" />
                Import
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Import Settings</DialogTitle>
                <DialogDescription>
                  Paste your exported settings JSON to restore your preferences
                </DialogDescription>
              </DialogHeader>
              <Textarea
                placeholder="Paste settings JSON here..."
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={6}
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setImportDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleImport} disabled={!importText.trim()}>
                  Import Settings
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Button variant="outline" size="sm" onClick={resetToDefaults}>
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
        </div>
      </div>

      <Tabs defaultValue="theme" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="theme" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            Theme & Colors
          </TabsTrigger>
          <TabsTrigger value="layout" className="flex items-center gap-2">
            <Layout className="h-4 w-4" />
            Layout & Spacing
          </TabsTrigger>
          <TabsTrigger value="accessibility" className="flex items-center gap-2">
            <Accessibility className="h-4 w-4" />
            Accessibility
          </TabsTrigger>
          <TabsTrigger value="advanced" className="flex items-center gap-2">
            <Settings2 className="h-4 w-4" />
            Advanced
          </TabsTrigger>
        </TabsList>

        <TabsContent value="theme" className="space-y-6">
          {/* Theme Mode Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sun className="h-5 w-5" />
                Theme Mode
              </CardTitle>
              <CardDescription>
                Choose your preferred theme mode for the dashboard
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { value: 'light', icon: Sun, label: 'Light', description: 'Clean and bright' },
                  { value: 'dark', icon: Moon, label: 'Dark', description: 'Easy on the eyes' },
                  { value: 'system', icon: Monitor, label: 'System', description: 'Matches device' },
                ].map((mode) => (
                  <motion.button
                    key={mode.value}
                    onClick={() => setThemeMode(mode.value as ThemeMode)}
                    className={cn(
                      "relative p-4 rounded-lg border-2 text-left transition-all",
                      settings.mode === mode.value
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50 hover:bg-accent/50"
                    )}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <mode.icon className="h-5 w-5 text-primary" />
                      <span className="font-medium">{mode.label}</span>
                      {settings.mode === mode.value && (
                        <Check className="h-4 w-4 text-primary ml-auto" />
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{mode.description}</p>
                  </motion.button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Color Scheme Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-5 w-5" />
                Color Scheme
              </CardTitle>
              <CardDescription>
                Select from agricultural-inspired color palettes designed for AgrInova
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.entries(THEME_CONFIGS).map(([key, theme]) => (
                  <motion.div
                    key={key}
                    className="space-y-3"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <ThemePreview
                      colorScheme={key as ColorScheme}
                      mode={currentTheme}
                      isSelected={settings.colorScheme === key}
                      onClick={() => setColorScheme(key as ColorScheme)}
                      className="h-24 cursor-pointer"
                    />
                    <div className="text-center">
                      <h4 className="font-medium text-sm">{theme.name}</h4>
                      <p className="text-xs text-muted-foreground">{theme.description}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="layout" className="space-y-6">
          {/* Typography */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Type className="h-5 w-5" />
                Typography
              </CardTitle>
              <CardDescription>
                Adjust font sizes for better readability
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-3">
                {Object.entries(FONT_SIZE_CONFIG).map(([key, font]) => (
                  <button
                    key={key}
                    onClick={() => setFontSize(key as any)}
                    className={cn(
                      "p-4 rounded-lg border-2 text-center transition-all",
                      settings.fontSize === key
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50 hover:bg-accent/50"
                    )}
                  >
                    <div className="text-2xl font-medium mb-2">{font.preview}</div>
                    <div className="font-medium text-sm">{font.name}</div>
                    <div className="text-xs text-muted-foreground">{font.value}</div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Layout Density */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Layout className="h-5 w-5" />
                Layout Density
              </CardTitle>
              <CardDescription>
                Control the spacing and padding throughout the dashboard
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Object.entries(DENSITY_CONFIG).map(([key, density]) => (
                  <motion.button
                    key={key}
                    onClick={() => setDensity(key as any)}
                    className={cn(
                      "w-full p-4 rounded-lg border-2 text-left transition-all flex items-center justify-between",
                      settings.density === key
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50 hover:bg-accent/50"
                    )}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                  >
                    <div>
                      <div className="font-medium mb-1">{density.name}</div>
                      <div className="text-sm text-muted-foreground">{density.description}</div>
                    </div>
                    {settings.density === key && (
                      <Check className="h-5 w-5 text-primary" />
                    )}
                  </motion.button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Border Radius */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Circle className="h-5 w-5" />
                Corner Roundness
              </CardTitle>
              <CardDescription>
                Adjust the border radius of components
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-3">
                {Object.entries(BORDER_RADIUS_CONFIG).map(([key, radius]) => (
                  <button
                    key={key}
                    onClick={() => setBorderRadius(key as any)}
                    className={cn(
                      "p-4 rounded-lg border-2 text-center transition-all",
                      settings.borderRadius === key
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50 hover:bg-accent/50"
                    )}
                  >
                    <div className="text-lg mb-2">{radius.preview}</div>
                    <div className="font-medium text-sm">{radius.name}</div>
                    <div className="text-xs text-muted-foreground">{radius.value}</div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="accessibility" className="space-y-6">
          {/* Motion & Animations */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5" />
                Motion & Animations
              </CardTitle>
              <CardDescription>
                Control animations and transitions for better accessibility
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="font-medium">Enable Animations</Label>
                  <div className="text-sm text-muted-foreground">
                    Turn off to disable all animations and transitions
                  </div>
                </div>
                <Switch
                  checked={settings.animations}
                  onCheckedChange={setAnimations}
                />
              </div>
              
              <Separator />
              
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="font-medium">Reduce Motion</Label>
                  <div className="text-sm text-muted-foreground">
                    Minimize animations for users sensitive to motion
                  </div>
                </div>
                <Switch
                  checked={settings.reducedMotion}
                  onCheckedChange={setReducedMotion}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="advanced" className="space-y-6">
          {/* Sidebar Behavior */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Smartphone className="h-5 w-5" />
                Sidebar Behavior
              </CardTitle>
              <CardDescription>
                Control how the sidebar behaves across different screen sizes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Select
                value={settings.sidebarBehavior}
                onValueChange={(value: any) => setSidebarBehavior(value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto (Responsive)</SelectItem>
                  <SelectItem value="expanded">Always Expanded</SelectItem>
                  <SelectItem value="collapsed">Always Collapsed</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Compact Mode */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MoreHorizontal className="h-5 w-5" />
                Display Options
              </CardTitle>
              <CardDescription>
                Additional display preferences for power users
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="font-medium">Compact Mode</Label>
                  <div className="text-sm text-muted-foreground">
                    Reduce spacing for information-dense layouts
                  </div>
                </div>
                <Switch
                  checked={settings.compactMode}
                  onCheckedChange={setCompactMode}
                />
              </div>
            </CardContent>
          </Card>

          {/* Current Settings Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Settings Summary</CardTitle>
              <CardDescription>
                Overview of your current appearance preferences
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Theme:</span>
                    <Badge variant="secondary">{settings.mode}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Color Scheme:</span>
                    <Badge variant="secondary">
                      {THEME_CONFIGS[settings.colorScheme]?.name}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Font Size:</span>
                    <Badge variant="secondary">
                      {FONT_SIZE_CONFIG[settings.fontSize].name}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Density:</span>
                    <Badge variant="secondary">
                      {DENSITY_CONFIG[settings.density].name}
                    </Badge>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Border Radius:</span>
                    <Badge variant="secondary">
                      {BORDER_RADIUS_CONFIG[settings.borderRadius].name}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Animations:</span>
                    <Badge variant={settings.animations ? "default" : "secondary"}>
                      {settings.animations ? "Enabled" : "Disabled"}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Reduced Motion:</span>
                    <Badge variant={settings.reducedMotion ? "default" : "secondary"}>
                      {settings.reducedMotion ? "On" : "Off"}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Compact Mode:</span>
                    <Badge variant={settings.compactMode ? "default" : "secondary"}>
                      {settings.compactMode ? "On" : "Off"}
                    </Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}