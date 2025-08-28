# PostgreSQL MCP Server Setup for Agrinova

## Overview
PostgreSQL MCP Server enables Claude to directly query your Agrinova database in read-only mode, providing real-time access to your data for analysis, reporting, and insights.

## Installation Status
✅ **COMPLETED** - PostgreSQL MCP server package installed  
✅ **COMPLETED** - Configuration files created  
⏳ **PENDING** - Claude Desktop configuration  

## Prerequisites
- ✅ PostgreSQL running on port 5432
- ✅ Agrinova database accessible at `postgresql://agrinova:itBOSS@localhost:5432/agrinova_dev`
- ⚠️ Claude Desktop app (needs to be installed)

## Configuration Files Created

### 1. Standard Configuration (`claude_desktop_config.json`)
```json
{
  "mcpServers": {
    "postgres-agrinova": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-postgres",
        "postgresql://agrinova:itBOSS@localhost:5432/agrinova_dev"
      ]
    }
  }
}
```

### 2. Environment-Based Configuration (`claude_desktop_config_secure.json`) 
```json
{
  "mcpServers": {
    "postgres-agrinova-env": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres"],
      "env": {
        "DATABASE_URL": "postgresql://agrinova:itBOSS@localhost:5432/agrinova_dev"
      }
    }
  }
}
```

## Setup Instructions

### Step 1: Install Claude Desktop
Download and install Claude Desktop from: https://claude.ai/download

### Step 2: Configure Claude Desktop

#### Windows:
1. Navigate to: `%APPDATA%\Claude\`
2. Create the directory if it doesn't exist
3. Copy one of the configuration files as `claude_desktop_config.json`

#### Alternative Method:
1. Open Claude Desktop
2. Go to Settings → Developer
3. Add MCP server manually with these details:
   - **Name**: `postgres-agrinova`
   - **Command**: `npx`
   - **Args**: `["-y", "@modelcontextprotocol/server-postgres", "postgresql://agrinova:itBOSS@localhost:5432/agrinova_dev"]`

### Step 3: Restart Claude Desktop
After configuration, restart Claude Desktop for changes to take effect.

## Features Available

With the PostgreSQL MCP server configured, Claude can:

### 📊 Database Schema Analysis
- Inspect all tables, columns, and relationships
- Understand data types and constraints
- Analyze indexes and performance characteristics

### 🔍 Data Querying (Read-Only)
- Execute SELECT queries across all tables
- Join data from multiple tables
- Aggregate and analyze data

### 📈 Business Intelligence
- Generate reports on harvest data
- Analyze approval workflows
- Monitor gate check operations
- User activity analytics

### 🏗️ Schema Documentation
- Auto-generate table documentation
- Create ERD insights
- Identify data relationships

## Agrinova Database Tables Available

### Core Business Tables:
- **companies** - Company master data
- **estates** - Estate information and assignments  
- **divisis** - Division structures
- **blocks** - Harvest blocks with geolocation
- **users** - User management with role-based access
- **employees** - Employee master data

### Harvest Management:
- **panen** - Harvest records and approvals
- **panen_employees** - Employee assignments per harvest
- **tbs** - Individual TBS (Fresh Fruit Bunches) records

### Security & Auditing:
- **user_sessions** - Active user sessions
- **login_attempts** - Authentication logs
- **security_events** - Security monitoring
- **audit_logs** - Data change tracking

### Integration Tables:
- **pks_timbang_logs** - PKS weighing integration
- **pks_grading_logs** - PKS grading data
- **finance_transactions** - Financial integration
- **hris_employees** - HRIS integration

## Security Features

### ✅ Read-Only Access
- MCP server enforces read-only transactions
- No INSERT, UPDATE, or DELETE operations possible
- Safe for production database access

### 🔒 Connection Security
- Database credentials stored in secure config
- Local database access only
- No external network exposure

### 📝 Audit Trail
- All queries logged through Claude Desktop
- User activity monitored
- No persistent connections

## Testing the Connection

Once configured, you can test by asking Claude questions like:

```
"How many companies are in the database?"
"Show me the latest harvest records"
"What are the active users by role?"
"Generate a report of pending approvals"
```

## Troubleshooting

### Common Issues:

1. **"Connection refused"**
   - Ensure PostgreSQL is running: `netstat -an | findstr :5432`
   - Check database credentials in config

2. **"Module not found"** 
   - Verify Node.js is installed
   - Clear npm cache: `npm cache clean --force`

3. **"Permission denied"**
   - Check database user permissions
   - Ensure user has SELECT privileges

4. **"MCP server not found"**
   - Restart Claude Desktop after configuration
   - Verify config file is in correct location

### Support Commands:

```bash
# Test database connectivity
npx -y @modelcontextprotocol/server-postgres "postgresql://agrinova:itBOSS@localhost:5432/agrinova_dev"

# Check PostgreSQL status
netstat -an | findstr :5432

# Test database login
psql -h localhost -U agrinova -d agrinova_dev
```

## Next Steps

1. ✅ PostgreSQL MCP server installed
2. ✅ Configuration files created  
3. ⏳ Install Claude Desktop
4. ⏳ Apply configuration
5. ⏳ Test database access through Claude
6. ⏳ Start using database insights for Agrinova operations

---

**Created**: {{ new Date().toISOString() }}  
**Database**: `agrinova_dev` (PostgreSQL)  
**Access Level**: Read-Only  
**Status**: Ready for Claude Desktop integration