# 🔑 Kredensial Demo Agrinova - Login Testing

## 🌐 Demo URL
**Login Page**: [http://localhost:3000/login](http://localhost:3000/login)

---

## 👥 **KREDENSIAL TESTING - Copy & Paste Ready**

### 🔴 **Super Admin (System-wide Access)**
```
Email: super-admin@agrinova.com
Password: admin123
Dashboard: /dashboard/super-admin
```
- ✅ **Akses penuh ke semua company**
- ✅ **Manage Area Manager multi-company assignments**
- ✅ **System-wide user management**

### 🟠 **Company Admin (Company-scoped)**

#### PT Agrinova Sentosa (17 users)
```
Email: company-admin@agrinova.com
Password: admin123
Dashboard: /dashboard/company-admin
```

#### PT Sawit Makmur (5 users)
```
Email: company-admin-sawit@agrinova.com
Password: admin123
Dashboard: /dashboard/company-admin
```

#### PT Palm Jaya (5 users)
```
Email: company-admin-palm@agrinova.com
Password: admin123
Dashboard: /dashboard/company-admin
```
- ✅ **Hanya sees users dalam company mereka**
- ✅ **Multi-tab interface dengan analytics**
- ✅ **User management dengan estate/division filtering**

### 🟡 **Area Manager (Multi-company)**

#### Regional Area Manager (Agrinova + Sawit Makmur)
```
Email: area-manager@agrinova.com
Password: admin123
Dashboard: /dashboard/area-manager
```

#### Chief Area Manager (All 3 companies)
```
Email: area-manager-chief@agrinova.com
Password: admin123
Dashboard: /dashboard/area-manager
```
- ✅ **3-tab interface: Org Chart, Direct Reports, User Management**
- ✅ **Cross-company user management**
- ✅ **Manager reporting relationships**

### 🟢 **Manager (Estate-scoped)**

#### Single Estate Manager (Sawit Jaya only)
```
Email: manager-agrinova@agrinova.com
Password: admin123
Dashboard: /dashboard/manager
```

#### Multi-Estate Manager (Sawit Indah + Perkebunan Utara)
```
Email: manager-multi-agrinova@agrinova.com
Password: admin123
Dashboard: /dashboard/manager
```
- ✅ **Estate assignment info card**
- ✅ **Hanya sees users dalam assigned estates**
- ✅ **Manage Asisten, Mandor, Satpam**

### 🔵 **Field Roles (Single-assignment)**

#### Asisten (Multi-division support)
```
Email: asisten-agrinova@agrinova.com
Password: admin123
Dashboard: /dashboard/asisten
```

#### Mandor (Field supervisor)
```
Email: mandor-agrinova@agrinova.com  
Password: admin123
Dashboard: /dashboard/mandor
```

#### Satpam (Security guard)
```
Email: satpam-agrinova@agrinova.com
Password: admin123
Dashboard: /dashboard/satpam
```

---

## ⚡ **Quick Access Legacy Credentials**

```
Username: admin
Password: admin123
Role: Super Admin
```

```
Username: manager
Password: admin123  
Role: Manager (Estate: Sawit Jaya)
```

```
Username: asisten
Password: admin123
Role: Asisten (Divisi: Divisi A)
```

```
Username: mandor
Password: admin123
Role: Mandor
```

```
Username: satpam
Password: admin123
Role: Satpam
```

---

## 🧪 **Testing Scenarios**

### **Scenario 1: Company Scoped Filtering**
1. **Login sebagai Company Admin Agrinova**
   - Email: `company-admin@agrinova.com` / `admin123`
   - Navigate to: `/dashboard/company-admin/users`
   - **Expected**: 17 users (hanya PT Agrinova Sentosa)

2. **Login sebagai Company Admin Sawit Makmur**
   - Email: `company-admin-sawit@agrinova.com` / `admin123`  
   - Navigate to: `/dashboard/company-admin/users`
   - **Expected**: 5 users (hanya PT Sawit Makmur)

### **Scenario 2: Manager Estate Filtering**
1. **Login sebagai Single Estate Manager**
   - Email: `manager-agrinova@agrinova.com` / `admin123`
   - Navigate to: `/dashboard/manager/users`
   - **Expected**: Users hanya dari estate "Sawit Jaya"

2. **Login sebagai Multi-Estate Manager**
   - Email: `manager-multi-agrinova@agrinova.com` / `admin123`
   - Navigate to: `/dashboard/manager/users`  
   - **Expected**: Users dari estate "Sawit Indah" + "Perkebunan Utara"

### **Scenario 3: Area Manager Multi-Company**
1. **Login sebagai Regional Area Manager**
   - Email: `area-manager@agrinova.com` / `admin123`
   - Navigate to: `/dashboard/area-manager/users`
   - **Expected**: Users dari PT Agrinova + PT Sawit Makmur

2. **Login sebagai Chief Area Manager**
   - Email: `area-manager-chief@agrinova.com` / `admin123`
   - Navigate to: `/dashboard/area-manager/users`
   - **Expected**: Users dari semua 3 companies

---

## 📊 **User Distribution per Company**

### **PT Agrinova Sentosa (17 users)**
- Company Admin: 1
- Area Manager: 2 (multi-company)  
- Manager: 3 (1 single, 1 multi, 1 legacy)
- Asisten: 3
- Mandor: 3  
- Satpam: 3
- Legacy: 2

### **PT Sawit Makmur (5 users)**
- Company Admin: 1
- Manager: 1
- Asisten: 1
- Mandor: 1
- Satpam: 1

### **PT Palm Jaya (5 users)**  
- Company Admin: 1
- Manager: 1
- Asisten: 1
- Mandor: 1
- Satpam: 1

---

## 🔍 **Validation Checklist**

### ✅ **Company Admin Test**
- [ ] Only sees users from their company
- [ ] Cannot access users from other companies
- [ ] Multi-tab interface working
- [ ] User creation restricted to company scope

### ✅ **Manager Test** 
- [ ] Only sees users from assigned estates
- [ ] Estate assignment info displayed correctly
- [ ] Cannot manage users outside estate scope
- [ ] Multi-estate assignment working

### ✅ **Area Manager Test**
- [ ] Cross-company access working  
- [ ] Organizational chart displays correctly
- [ ] Direct reports show Manager assignments
- [ ] Multi-company user management

### ✅ **Role Hierarchy Test**
- [ ] Super Admin → All users
- [ ] Company Admin → Company users  
- [ ] Area Manager → Multi-company users
- [ ] Manager → Estate users
- [ ] Field roles → Limited access

---

## 🚨 **Troubleshooting**

### **Login Issues**
- Pastikan database sudah di-seed dengan `npx ts-node apps/api/prisma/standardized-seed.ts`
- Cek database connection di `.env` file
- Verify user exists dengan credentials yang benar

### **Permission Issues**  
- Check role assignments in database
- Verify company/estate assignments
- Confirm hierarchical relationships

### **UI Issues**
- Clear browser cache
- Check for JavaScript console errors
- Verify component routing

---

**🎯 Ready for comprehensive hierarchical user management testing!**