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
import { Grid3X3, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';

interface CompanyAdminDivisionsPageProps {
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
  company?: CompanyNode | null;
}

interface DivisionNode {
  id: string;
  name: string;
  code: string;
  estateId: string;
  estate?: {
    id: string;
    name: string;
    company?: CompanyNode | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

const GET_COMPANY_CONTEXT = gql`
  query GetCompanyContextForDivision {
    companies(page: 1, limit: 100) {
      data {
        id
        name
      }
    }
  }
`;

const GET_ESTATES = gql`
  query GetEstatesForDivisionForm {
    estates {
      id
      name
      companyId
      company {
        id
        name
      }
    }
  }
`;

const GET_DIVISIONS = gql`
  query GetDivisionsForCompanyAdmin {
    divisions {
      id
      name
      code
      estateId
      estate {
        id
        name
        company {
          id
          name
        }
      }
      createdAt
      updatedAt
    }
  }
`;

const CREATE_DIVISION = gql`
  mutation CreateDivisionForCompanyAdmin($input: CreateDivisionInput!) {
    createDivision(input: $input) {
      id
      name
      code
      estateId
      estate {
        id
        name
        company {
          id
          name
        }
      }
      createdAt
      updatedAt
    }
  }
`;

const UPDATE_DIVISION = gql`
  mutation UpdateDivisionForCompanyAdmin($input: UpdateDivisionInput!) {
    updateDivision(input: $input) {
      id
      name
      code
      estateId
      estate {
        id
        name
        company {
          id
          name
        }
      }
      createdAt
      updatedAt
    }
  }
`;

const DELETE_DIVISION = gql`
  mutation DeleteDivisionForCompanyAdmin($id: ID!) {
    deleteDivision(id: $id)
  }
`;

export default function CompanyAdminDivisionsPage({ user }: CompanyAdminDivisionsPageProps) {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingDivision, setEditingDivision] = useState<DivisionNode | null>(null);
  const [deletingDivision, setDeletingDivision] = useState<DivisionNode | null>(null);
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formEstateId, setFormEstateId] = useState('');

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

  const [createDivision, { loading: creating }] = useMutation(CREATE_DIVISION, {
    onCompleted: () => {
      toast({
        title: 'Division created',
        description: 'Divisi berhasil dibuat.',
      });
      setIsCreateOpen(false);
      resetForm();
      refetchDivisions();
    },
    onError: (error) => {
      toast({
        title: 'Create failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const [updateDivision, { loading: updating }] = useMutation(UPDATE_DIVISION, {
    onCompleted: () => {
      toast({
        title: 'Division updated',
        description: 'Divisi berhasil diperbarui.',
      });
      setEditingDivision(null);
      resetForm();
      refetchDivisions();
    },
    onError: (error) => {
      toast({
        title: 'Update failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const [deleteDivision, { loading: deleting }] = useMutation(DELETE_DIVISION, {
    onCompleted: () => {
      toast({
        title: 'Division deleted',
        description: 'Divisi berhasil dihapus.',
      });
      setDeletingDivision(null);
      refetchDivisions();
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

  const estateNameByID = useMemo(() => {
    const map = new Map<string, string>();
    estates.forEach((estate) => map.set(estate.id, estate.name));
    return map;
  }, [estates]);

  const divisions = useMemo(() => {
    const base = divisionData?.divisions || [];
    const byCompany = currentCompanyId
      ? base.filter((division) => {
        const estateCompanyId = division.estate?.company?.id;
        if (estateCompanyId) {
          return estateCompanyId === currentCompanyId;
        }
        return estates.some((estate) => estate.id === division.estateId);
      })
      : base;
    if (!search.trim()) {
      return byCompany;
    }
    const q = search.toLowerCase();
    return byCompany.filter(
      (division) =>
        division.name.toLowerCase().includes(q) ||
        division.code.toLowerCase().includes(q) ||
        (division.estate?.name || '').toLowerCase().includes(q),
    );
  }, [divisionData?.divisions, currentCompanyId, estates, search]);

  function resetForm() {
    setFormName('');
    setFormCode('');
    setFormEstateId('');
  }

  function openCreateDialog() {
    resetForm();
    setIsCreateOpen(true);
  }

  function openEditDialog(division: DivisionNode) {
    setEditingDivision(division);
    setFormName(division.name);
    setFormCode(division.code);
    setFormEstateId(division.estateId);
  }

  async function handleCreate() {
    if (!formName.trim()) {
      toast({
        title: 'Validation',
        description: 'Nama divisi wajib diisi.',
        variant: 'destructive',
      });
      return;
    }
    if (!formCode.trim()) {
      toast({
        title: 'Validation',
        description: 'Kode divisi wajib diisi.',
        variant: 'destructive',
      });
      return;
    }
    if (!formEstateId) {
      toast({
        title: 'Validation',
        description: 'Estate wajib dipilih.',
        variant: 'destructive',
      });
      return;
    }
    await createDivision({
      variables: {
        input: {
          name: formName.trim(),
          code: formCode.trim(),
          estateId: formEstateId,
        },
      },
    });
  }

  async function handleUpdate() {
    if (!editingDivision) return;
    if (!formName.trim()) {
      toast({
        title: 'Validation',
        description: 'Nama divisi wajib diisi.',
        variant: 'destructive',
      });
      return;
    }
    if (!formCode.trim()) {
      toast({
        title: 'Validation',
        description: 'Kode divisi wajib diisi.',
        variant: 'destructive',
      });
      return;
    }
    await updateDivision({
      variables: {
        input: {
          id: editingDivision.id,
          name: formName.trim(),
          code: formCode.trim(),
        },
      },
    });
  }

  return (
    <CompanyAdminDashboardLayout
      title="Division Management"
      description="CRUD divisi untuk estate di company Anda"
    >
      <div className="space-y-6">
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => {
              refetchCompanies();
              refetchEstates();
              refetchDivisions();
            }}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button onClick={openCreateDialog}>
            <Plus className="mr-2 h-4 w-4" />
            New Division
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Grid3X3 className="h-5 w-5" />
              Divisions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search divisions..."
                className="pl-9"
              />
            </div>

            <div className="overflow-x-auto rounded-md border bg-white">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Estate</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(loadingCompanies || loadingEstates || loadingDivisions) && (
                    <TableRow>
                      <TableCell colSpan={5}>Loading divisions...</TableCell>
                    </TableRow>
                  )}
                  {!loadingCompanies && !loadingEstates && !loadingDivisions && divisions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5}>No divisions found.</TableCell>
                    </TableRow>
                  )}
                  {divisions.map((division) => (
                    <TableRow key={division.id}>
                      <TableCell className="font-medium">{division.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{division.code}</Badge>
                      </TableCell>
                      <TableCell>{division.estate?.name || estateNameByID.get(division.estateId) || '-'}</TableCell>
                      <TableCell>{division.estate?.company?.name || '-'}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => openEditDialog(division)}>
                            <Pencil className="mr-1 h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setDeletingDivision(division)}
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
            <DialogTitle>Create Division</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Division name"
            />
            <Input
              value={formCode}
              onChange={(e) => setFormCode(e.target.value)}
              placeholder="Division code"
            />
            <Select value={formEstateId} onValueChange={setFormEstateId}>
              <SelectTrigger>
                <SelectValue placeholder="Select estate" />
              </SelectTrigger>
              <SelectContent>
                {estates.map((estate) => (
                  <SelectItem key={estate.id} value={estate.id}>
                    {estate.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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

      <Dialog open={!!editingDivision} onOpenChange={(open) => !open && setEditingDivision(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Division</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Division name"
            />
            <Input
              value={formCode}
              onChange={(e) => setFormCode(e.target.value)}
              placeholder="Division code"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingDivision(null)}>
              Cancel
            </Button>
            <Button onClick={handleUpdate} disabled={updating}>
              {updating ? 'Saving...' : 'Update'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingDivision} onOpenChange={(open) => !open && setDeletingDivision(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete division?</AlertDialogTitle>
            <AlertDialogDescription>
              Divisi "{deletingDivision?.name}" akan dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={() => {
                if (deletingDivision) {
                  deleteDivision({ variables: { id: deletingDivision.id } });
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

