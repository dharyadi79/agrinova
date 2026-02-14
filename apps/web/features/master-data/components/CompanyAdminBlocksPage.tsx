'use client';

import React, { useMemo, useState } from 'react';
import { gql } from 'graphql-tag';
import { useMutation, useQuery } from '@apollo/client/react';
import { CompanyAdminDashboardLayout } from '@/components/layouts/role-layouts/CompanyAdminDashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Pencil, Plus, RefreshCw, Search, Square, Trash2 } from 'lucide-react';

interface CompanyAdminBlocksPageProps {
  user?: any;
  locale?: string;
}

interface CompanyNode {
  id: string;
  name: string;
}

interface EstateNode {
  id: string;
  name: string;
  companyId: string;
}

interface DivisionNode {
  id: string;
  name: string;
  estateId: string;
  estate?: EstateNode | null;
}

interface BlockNode {
  id: string;
  blockCode: string;
  name: string;
  luasHa?: number | null;
  cropType?: string | null;
  plantingYear?: number | null;
  divisionId: string;
  division?: {
    id: string;
    name: string;
    estate?: {
      id: string;
      name: string;
      company?: CompanyNode | null;
    } | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

const GET_COMPANY_CONTEXT = gql`
  query GetCompanyContextForBlocks {
    companies(page: 1, limit: 100) {
      data {
        id
        name
      }
    }
  }
`;

const GET_ESTATES = gql`
  query GetEstatesForBlockForm {
    estates {
      id
      name
      companyId
    }
  }
`;

const GET_DIVISIONS = gql`
  query GetDivisionsForBlockForm {
    divisions {
      id
      name
      estateId
      estate {
        id
        name
        companyId
      }
    }
  }
`;

const GET_BLOCKS = gql`
  query GetBlocksForCompanyAdmin {
    blocks {
      id
      blockCode
      name
      luasHa
      cropType
      plantingYear
      divisionId
      division {
        id
        name
        estate {
          id
          name
          company {
            id
            name
          }
        }
      }
      createdAt
      updatedAt
    }
  }
`;

const CREATE_BLOCK = gql`
  mutation CreateBlockForCompanyAdmin($input: CreateBlockInput!) {
    createBlock(input: $input) {
      id
      blockCode
      name
      luasHa
      cropType
      plantingYear
      divisionId
      division {
        id
        name
      }
      createdAt
      updatedAt
    }
  }
`;

const UPDATE_BLOCK = gql`
  mutation UpdateBlockForCompanyAdmin($input: UpdateBlockInput!) {
    updateBlock(input: $input) {
      id
      blockCode
      name
      luasHa
      cropType
      plantingYear
      divisionId
      division {
        id
        name
      }
      createdAt
      updatedAt
    }
  }
`;

const DELETE_BLOCK = gql`
  mutation DeleteBlockForCompanyAdmin($id: ID!) {
    deleteBlock(id: $id)
  }
`;

export default function CompanyAdminBlocksPage({ user }: CompanyAdminBlocksPageProps) {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<BlockNode | null>(null);
  const [deletingBlock, setDeletingBlock] = useState<BlockNode | null>(null);

  const [formBlockCode, setFormBlockCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formDivisionId, setFormDivisionId] = useState('');
  const [formLuasHa, setFormLuasHa] = useState('');
  const [formCropType, setFormCropType] = useState('');
  const [formPlantingYear, setFormPlantingYear] = useState('');

  const {
    data: companyData,
    loading: loadingCompanies,
    refetch: refetchCompanies,
  } = useQuery<{ companies: { data: CompanyNode[] } }>(GET_COMPANY_CONTEXT);
  const { data: estateData, loading: loadingEstates, refetch: refetchEstates } = useQuery<{
    estates: EstateNode[];
  }>(GET_ESTATES);
  const { data: divisionData, loading: loadingDivisions, refetch: refetchDivisions } = useQuery<{
    divisions: DivisionNode[];
  }>(GET_DIVISIONS);
  const { data: blockData, loading: loadingBlocks, refetch: refetchBlocks } = useQuery<{
    blocks: BlockNode[];
  }>(GET_BLOCKS);

  const [createBlock, { loading: creating }] = useMutation(CREATE_BLOCK, {
    onCompleted: () => {
      toast({
        title: 'Block created',
        description: 'Blok berhasil dibuat.',
      });
      setIsCreateOpen(false);
      resetForm();
      refetchBlocks();
    },
    onError: (error) => {
      toast({
        title: 'Create failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const [updateBlock, { loading: updating }] = useMutation(UPDATE_BLOCK, {
    onCompleted: () => {
      toast({
        title: 'Block updated',
        description: 'Blok berhasil diperbarui.',
      });
      setEditingBlock(null);
      resetForm();
      refetchBlocks();
    },
    onError: (error) => {
      toast({
        title: 'Update failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const [deleteBlock, { loading: deleting }] = useMutation(DELETE_BLOCK, {
    onCompleted: () => {
      toast({
        title: 'Block deleted',
        description: 'Blok berhasil dihapus.',
      });
      setDeletingBlock(null);
      refetchBlocks();
    },
    onError: (error) => {
      toast({
        title: 'Delete failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const companies = companyData?.companies?.data || [];
  const companyIdFromUser =
    user?.companyId || user?.company?.id || user?.companies?.[0]?.id || null;
  const currentCompanyId = companyIdFromUser || companies[0]?.id || null;

  const estates = useMemo(() => {
    const base = estateData?.estates || [];
    return currentCompanyId ? base.filter((estate) => estate.companyId === currentCompanyId) : base;
  }, [estateData?.estates, currentCompanyId]);

  const divisions = useMemo(() => {
    const base = divisionData?.divisions || [];
    const estateIDs = new Set(estates.map((estate) => estate.id));
    return base.filter((division) => estateIDs.has(division.estateId));
  }, [divisionData?.divisions, estates]);

  const divisionNameByID = useMemo(() => {
    const map = new Map<string, string>();
    divisions.forEach((division) => map.set(division.id, division.name));
    return map;
  }, [divisions]);

  const blocks = useMemo(() => {
    const base = blockData?.blocks || [];
    const byCompany = currentCompanyId
      ? base.filter((block) => block.division?.estate?.company?.id === currentCompanyId)
      : base;
    if (!search.trim()) {
      return byCompany;
    }
    const q = search.toLowerCase();
    return byCompany.filter(
      (block) =>
        block.name.toLowerCase().includes(q) ||
        block.blockCode.toLowerCase().includes(q) ||
        (block.division?.name || '').toLowerCase().includes(q),
    );
  }, [blockData?.blocks, currentCompanyId, search]);

  function resetForm() {
    setFormBlockCode('');
    setFormName('');
    setFormDivisionId('');
    setFormLuasHa('');
    setFormCropType('');
    setFormPlantingYear('');
  }

  function openCreateDialog() {
    resetForm();
    setIsCreateOpen(true);
  }

  function openEditDialog(block: BlockNode) {
    setEditingBlock(block);
    setFormBlockCode(block.blockCode);
    setFormName(block.name);
    setFormDivisionId(block.divisionId);
    setFormLuasHa(block.luasHa === null || block.luasHa === undefined ? '' : String(block.luasHa));
    setFormCropType(block.cropType || '');
    setFormPlantingYear(
      block.plantingYear === null || block.plantingYear === undefined
        ? ''
        : String(block.plantingYear),
    );
  }

  function parseLuasHaInput(): number | undefined {
    if (!formLuasHa.trim()) return undefined;
    const num = Number(formLuasHa);
    if (Number.isNaN(num)) {
      throw new Error('Luas Ha harus berupa angka.');
    }
    return num;
  }

  function parsePlantingYearInput(): number | undefined {
    if (!formPlantingYear.trim()) return undefined;
    const num = Number(formPlantingYear);
    if (Number.isNaN(num)) {
      throw new Error('Tahun tanam harus berupa angka.');
    }
    return num;
  }

  async function handleCreate() {
    if (!formBlockCode.trim() || !formName.trim() || !formDivisionId) {
      toast({
        title: 'Validation',
        description: 'Kode blok, nama, dan divisi wajib diisi.',
        variant: 'destructive',
      });
      return;
    }
    try {
      const luasHa = parseLuasHaInput();
      const plantingYear = parsePlantingYearInput();
      await createBlock({
        variables: {
          input: {
            blockCode: formBlockCode.trim(),
            name: formName.trim(),
            divisionId: formDivisionId,
            luasHa: luasHa ?? null,
            cropType: formCropType.trim() || null,
            plantingYear: plantingYear ?? null,
          },
        },
      });
    } catch (error: any) {
      toast({
        title: 'Validation',
        description: error.message || 'Input tidak valid.',
        variant: 'destructive',
      });
    }
  }

  async function handleUpdate() {
    if (!editingBlock) return;
    if (!formBlockCode.trim() || !formName.trim()) {
      toast({
        title: 'Validation',
        description: 'Kode blok dan nama wajib diisi.',
        variant: 'destructive',
      });
      return;
    }
    try {
      const luasHa = parseLuasHaInput();
      const plantingYear = parsePlantingYearInput();
      await updateBlock({
        variables: {
          input: {
            id: editingBlock.id,
            blockCode: formBlockCode.trim(),
            name: formName.trim(),
            luasHa: luasHa ?? null,
            cropType: formCropType.trim() || null,
            plantingYear: plantingYear ?? null,
          },
        },
      });
    } catch (error: any) {
      toast({
        title: 'Validation',
        description: error.message || 'Input tidak valid.',
        variant: 'destructive',
      });
    }
  }

  return (
    <CompanyAdminDashboardLayout
      title="Block Management"
      description="CRUD blok untuk divisi di company Anda"
    >
      <div className="space-y-6">
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => {
              refetchCompanies();
              refetchEstates();
              refetchDivisions();
              refetchBlocks();
            }}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button onClick={openCreateDialog}>
            <Plus className="mr-2 h-4 w-4" />
            New Block
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Square className="h-5 w-5" />
              Blocks
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search blocks..."
                className="pl-9"
              />
            </div>

            <div className="overflow-x-auto rounded-md border bg-white">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Division</TableHead>
                    <TableHead className="text-right">Luas (Ha)</TableHead>
                    <TableHead className="text-right">Planting Year</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(loadingCompanies || loadingEstates || loadingDivisions || loadingBlocks) && (
                    <TableRow>
                      <TableCell colSpan={6}>Loading blocks...</TableCell>
                    </TableRow>
                  )}
                  {!loadingCompanies &&
                    !loadingEstates &&
                    !loadingDivisions &&
                    !loadingBlocks &&
                    blocks.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6}>No blocks found.</TableCell>
                      </TableRow>
                    )}
                  {blocks.map((block) => (
                    <TableRow key={block.id}>
                      <TableCell>
                        <Badge variant="outline">{block.blockCode}</Badge>
                      </TableCell>
                      <TableCell className="font-medium">{block.name}</TableCell>
                      <TableCell>{block.division?.name || divisionNameByID.get(block.divisionId) || '-'}</TableCell>
                      <TableCell className="text-right">
                        {block.luasHa === null || block.luasHa === undefined
                          ? '-'
                          : block.luasHa.toLocaleString('id-ID')}
                      </TableCell>
                      <TableCell className="text-right">
                        {block.plantingYear === null || block.plantingYear === undefined
                          ? '-'
                          : block.plantingYear}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => openEditDialog(block)}>
                            <Pencil className="mr-1 h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setDeletingBlock(block)}
                          >
                            <Trash2 className="mr-1 h-3.5 w-3.5" />
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Block</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Input
              value={formBlockCode}
              onChange={(e) => setFormBlockCode(e.target.value)}
              placeholder="Block code"
            />
            <Input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Block name"
            />
            <Select value={formDivisionId} onValueChange={setFormDivisionId}>
              <SelectTrigger>
                <SelectValue placeholder="Select division" />
              </SelectTrigger>
              <SelectContent>
                {divisions.map((division) => (
                  <SelectItem key={division.id} value={division.id}>
                    {division.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              value={formLuasHa}
              onChange={(e) => setFormLuasHa(e.target.value)}
              placeholder="Luas Ha (optional)"
            />
            <Input
              value={formPlantingYear}
              onChange={(e) => setFormPlantingYear(e.target.value)}
              placeholder="Planting year (optional)"
            />
            <Input
              value={formCropType}
              onChange={(e) => setFormCropType(e.target.value)}
              placeholder="Crop type (optional)"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={creating}>
              {creating ? 'Saving...' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingBlock} onOpenChange={(open) => !open && setEditingBlock(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Block</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Input
              value={formBlockCode}
              onChange={(e) => setFormBlockCode(e.target.value)}
              placeholder="Block code"
            />
            <Input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Block name"
            />
            <Input
              value={formLuasHa}
              onChange={(e) => setFormLuasHa(e.target.value)}
              placeholder="Luas Ha (optional)"
            />
            <Input
              value={formPlantingYear}
              onChange={(e) => setFormPlantingYear(e.target.value)}
              placeholder="Planting year (optional)"
            />
            <Input
              value={formCropType}
              onChange={(e) => setFormCropType(e.target.value)}
              placeholder="Crop type (optional)"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingBlock(null)}>
              Cancel
            </Button>
            <Button onClick={handleUpdate} disabled={updating}>
              {updating ? 'Saving...' : 'Update'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingBlock} onOpenChange={(open) => !open && setDeletingBlock(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete block?</AlertDialogTitle>
            <AlertDialogDescription>
              Blok "{deletingBlock?.name}" akan dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={() => {
                if (deletingBlock) {
                  deleteBlock({ variables: { id: deletingBlock.id } });
                }
              }}
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CompanyAdminDashboardLayout>
  );
}

