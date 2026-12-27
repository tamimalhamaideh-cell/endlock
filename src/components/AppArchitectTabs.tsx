import { useMemo, useState } from 'react';
import {
  Database,
  GitBranch,
  FolderTree,
  Table2,
  Shield,
  FileCode2,
  Download,
  Play,
  ArrowRight,
  Key,
  Link2,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import type { VirtualFiles } from '@/types';
import { sortVirtualPaths } from '@/utils/virtualBundler';

export interface ERFieldSpec {
  name: string;
  type: string;
  isPk?: boolean;
  isFk?: boolean;
  references?: string;
}

export interface ERTableSpec {
  id: string;
  name: string;
  labelAr: string;
  category: 'core' | 'commerce' | 'finance' | 'audit';
  fields: ERFieldSpec[];
}

export interface ERRelationSpec {
  fromTable: string;
  fromField: string;
  toTable: string;
  toField: string;
  cardinality: '1:N' | '1:1' | 'N:1' | 'M:N';
}

export interface ERIndexSpec {
  table: string;
  column: string;
  type: string;
}

function inferFieldType(fieldName: string): string {
  const lower = fieldName.toLowerCase();
  if (lower === 'id' || lower.endsWith('id')) return 'uuid';
  if (/price|total|amount|vat|subtotal|rate|balance|fee|revenue/.test(lower)) return 'decimal(12,2)';
  if (/stock|qty|count|points|qty/.test(lower)) return 'integer';
  if (/date|at|timestamp/.test(lower)) return 'timestamptz';
  if (/items|roles|rules|metadata|totals/.test(lower)) return 'jsonb';
  if (/active|enabled|isolated|paid|verified/.test(lower)) return 'boolean';
  return 'text';
}

export function extractERModelFromSchema(
  files?: VirtualFiles,
  promptContext = ''
): {
  tables: ERTableSpec[];
  relations: ERRelationSpec[];
  indexes: ERIndexSpec[];
  normalization: string;
  fusedIndustries: string[];
  title: string;
} {
  const rawSchema = files?.['APP_SCHEMA.json'];
  let parsed: Record<string, unknown> | null = null;
  if (rawSchema) {
    try {
      parsed = JSON.parse(rawSchema) as Record<string, unknown>;
    } catch {
      parsed = null;
    }
  }

  const promptLower = promptContext.toLowerCase();
  const hasBooking = /book|clinic|salon|hotel|appointment|reservation|عيادة|حجز|فندق/.test(promptLower);
  const hasMarketplace = /market|vendor|escrow|multi-?vendor|متجر متعدد|بائع/.test(promptLower);
  const hasInvoice = /vat|invoice|tax|pos|ksa|zatca|store|shop|ecommerce|فاتورة|ضريبة|متجر/.test(promptLower);

  if (parsed && Array.isArray(parsed.tables)) {
    const tables: ERTableSpec[] = [];
    const relations: ERRelationSpec[] = [];
    for (const entry of parsed.tables as Array<Record<string, unknown>>) {
      const name = String(entry.name || 'records');
      const rawCols = Array.isArray(entry.columns) ? (entry.columns as Array<string | Record<string, unknown>>) : [];
      const fields: ERFieldSpec[] = rawCols.map(c => {
        if (typeof c === 'string') {
          return {
            name: c,
            type: inferFieldType(c),
            isPk: c === 'id' || c === `${name.slice(0, -1)}Id`,
            isFk: c !== 'id' && /_id$|Id$/.test(c),
          };
        }
        return {
          name: String(c.name || 'id'),
          type: String(c.type || inferFieldType(String(c.name || 'id'))),
          isPk: Boolean(c.pk),
          isFk: Boolean(c.fk),
          references: typeof c.references === 'string' ? c.references : undefined,
        };
      });
      tables.push({
        id: name,
        name,
        labelAr: String(entry.labelAr || name),
        category:
          entry.category === 'commerce' || entry.category === 'finance' || entry.category === 'audit'
            ? entry.category
            : 'core',
        fields: fields.length > 0 ? fields : [{ name: 'id', type: 'uuid', isPk: true }],
      });
    }
    if (Array.isArray(parsed.relations)) {
      for (const rel of parsed.relations as Array<Record<string, unknown>>) {
        const card = rel.cardinality;
        relations.push({
          fromTable: String(rel.fromTable || ''),
          fromField: String(rel.fromField || ''),
          toTable: String(rel.toTable || ''),
          toField: String(rel.toField || 'id'),
          cardinality: card === '1:1' || card === 'N:1' || card === 'M:N' ? card : '1:N',
        });
      }
    }
    const indexes: ERIndexSpec[] = Array.isArray(parsed.indexes)
      ? (parsed.indexes as Array<Record<string, unknown>>).map(ix => ({
          table: String(ix.table || ''),
          column: String(ix.column || ''),
          type: String(ix.type || 'BTREE'),
        }))
      : [];
    const fusedIndustries = Array.isArray(parsed.fusedIndustries)
      ? parsed.fusedIndustries.map(String)
      : [];
    const normalization = typeof parsed.normalization === 'string' ? parsed.normalization : '3NF';
    if (tables.length > 0) {
      return {
        tables,
        relations,
        indexes,
        normalization,
        fusedIndustries,
        title: String(parsed.title || 'Enterprise Relational Schema'),
      };
    }
  }

  if (parsed && parsed.entities && typeof parsed.entities === 'object' && !Array.isArray(parsed.entities)) {
    const entitiesObj = parsed.entities as Record<string, unknown>;
    const tables: ERTableSpec[] = Object.entries(entitiesObj).map(([tableName, cols]) => {
      const colNames = Array.isArray(cols) ? cols.map(String) : ['id', 'title', 'status'];
      return {
        id: tableName,
        name: tableName,
        labelAr: tableName,
        category:
          /order|cart|product/.test(tableName)
            ? 'commerce'
            : /invoice|payment|tax|ledger/.test(tableName)
            ? 'finance'
            : /audit|log/.test(tableName)
            ? 'audit'
            : 'core',
        fields: colNames.map(c => ({
          name: c,
          type: inferFieldType(c),
          isPk: c === 'id' || c === 'orderId',
          isFk: c !== 'id' && c !== 'orderId' && /(?:Id|_id)$/.test(c),
        })),
      };
    });

    if (!tables.some(t => t.id === 'tax_invoices')) {
      tables.push({
        id: 'tax_invoices',
        name: 'tax_invoices',
        labelAr: 'الفواتير الضريبية',
        category: 'finance',
        fields: [
          { name: 'id', type: 'uuid', isPk: true },
          { name: 'order_id', type: 'uuid', isFk: true, references: 'orders.orderId' },
          { name: 'subtotal_sar', type: 'decimal(12,2)' },
          { name: 'vat_15_pct', type: 'decimal(12,2)' },
          { name: 'zatca_qr', type: 'text' },
        ],
      });
    }
    if (!tables.some(t => t.id === 'audit_logs')) {
      tables.push({
        id: 'audit_logs',
        name: 'audit_logs',
        labelAr: 'سجل التدقيق',
        category: 'audit',
        fields: [
          { name: 'id', type: 'uuid', isPk: true },
          { name: 'actor_role', type: 'text' },
          { name: 'action', type: 'text' },
          { name: 'created_at', type: 'timestamptz' },
        ],
      });
    }

    const relations: ERRelationSpec[] = [];
    if (tables.some(t => t.id === 'orders') && tables.some(t => t.id === 'customers')) {
      relations.push({
        fromTable: 'customers',
        fromField: 'id',
        toTable: 'orders',
        toField: 'tenantId',
        cardinality: '1:N',
      });
    }
    if (tables.some(t => t.id === 'orders') && tables.some(t => t.id === 'tax_invoices')) {
      relations.push({
        fromTable: 'orders',
        fromField: 'orderId',
        toTable: 'tax_invoices',
        toField: 'order_id',
        cardinality: '1:1',
      });
    }
    if (tables.some(t => t.id === 'products') && tables.some(t => t.id === 'orders')) {
      relations.push({
        fromTable: 'products',
        fromField: 'id',
        toTable: 'orders',
        toField: 'items',
        cardinality: '1:N',
      });
    }

    return {
      tables,
      relations,
      indexes: [],
      normalization: '3NF',
      fusedIndustries: [],
      title: String(parsed.title || 'App Schema ER Model'),
    };
  }

  // Synthesize rich relational tables directly from prompt or default Enterprise SaaS architecture
  const tables: ERTableSpec[] = [
    {
      id: 'users',
      name: 'users',
      labelAr: 'المستخدمون',
      category: 'core',
      fields: [
        { name: 'id', type: 'uuid', isPk: true },
        { name: 'email', type: 'text' },
        { name: 'role', type: 'enum(admin,staff,customer)' },
        { name: 'tenant_id', type: 'uuid' },
      ],
    },
    hasBooking
      ? {
          id: 'bookings',
          name: 'bookings',
          labelAr: 'الحجوزات والمواعيد',
          category: 'commerce',
          fields: [
            { name: 'id', type: 'uuid', isPk: true },
            { name: 'user_id', type: 'uuid', isFk: true, references: 'users.id' },
            { name: 'slot_time', type: 'timestamptz' },
            { name: 'status', type: 'fsm_state' },
            { name: 'fee_sar', type: 'decimal(12,2)' },
          ],
        }
      : {
          id: 'products',
          name: 'products',
          labelAr: 'المنتجات والخدمات',
          category: 'commerce',
          fields: [
            { name: 'id', type: 'uuid', isPk: true },
            { name: 'title', type: 'text' },
            { name: 'price_sar', type: 'decimal(12,2)' },
            { name: 'stock', type: 'integer' },
          ],
        },
    {
      id: hasMarketplace ? 'vendor_orders' : 'orders',
      name: hasMarketplace ? 'vendor_orders' : 'orders',
      labelAr: 'الطلبات والمعاملات',
      category: 'commerce',
      fields: [
        { name: 'id', type: 'uuid', isPk: true },
        { name: 'user_id', type: 'uuid', isFk: true, references: 'users.id' },
        { name: 'status', type: 'fsm_state' },
        { name: 'total_sar', type: 'decimal(12,2)' },
        { name: 'payment_method', type: 'enum(mada,apple_pay)' },
      ],
    },
    {
      id: 'tax_invoices',
      name: 'tax_invoices',
      labelAr: hasInvoice ? 'فواتير ضريبة 15%' : 'الفواتير الضريبية',
      category: 'finance',
      fields: [
        { name: 'id', type: 'uuid', isPk: true },
        {
          name: 'order_id',
          type: 'uuid',
          isFk: true,
          references: `${hasMarketplace ? 'vendor_orders' : 'orders'}.id`,
        },
        { name: 'vat_15_pct', type: 'decimal(12,2)' },
        { name: 'zatca_tlv_qr', type: 'text' },
      ],
    },
    {
      id: 'audit_logs',
      name: 'audit_logs',
      labelAr: 'سجل الأمان والتدقيق',
      category: 'audit',
      fields: [
        { name: 'id', type: 'uuid', isPk: true },
        { name: 'actor_id', type: 'uuid', isFk: true, references: 'users.id' },
        { name: 'action', type: 'text' },
        { name: 'masked_pii', type: 'boolean' },
      ],
    },
  ];

  const orderTbl = hasMarketplace ? 'vendor_orders' : 'orders';
  const relations: ERRelationSpec[] = [
    { fromTable: 'users', fromField: 'id', toTable: orderTbl, toField: 'user_id', cardinality: '1:N' },
    { fromTable: orderTbl, fromField: 'id', toTable: 'tax_invoices', toField: 'order_id', cardinality: '1:1' },
    { fromTable: 'users', fromField: 'id', toTable: 'audit_logs', toField: 'actor_id', cardinality: '1:N' },
  ];

  return {
    tables,
    relations,
    indexes: [],
    normalization: '3NF',
    fusedIndustries: [],
    title: 'Enterprise Relational Schema',
  };
}

interface ERDiagramPreviewProps {
  files?: VirtualFiles;
  promptContext?: string;
  isRtl?: boolean;
  compact?: boolean;
}

export function ERDiagramPreview({
  files,
  promptContext = '',
  isRtl = false,
  compact = false,
}: ERDiagramPreviewProps) {
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const { tables, relations, indexes, normalization, fusedIndustries, title } = useMemo(
    () => extractERModelFromSchema(files, promptContext),
    [files, promptContext]
  );

  const categoryStyles: Record<ERTableSpec['category'], string> = {
    core: 'border-indigo-200 bg-indigo-50/70 text-indigo-800',
    commerce: 'border-cyan-200 bg-cyan-50/70 text-cyan-800',
    finance: 'border-emerald-200 bg-emerald-50/70 text-emerald-800',
    audit: 'border-amber-200 bg-amber-50/70 text-amber-800',
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="rounded-xl border border-slate-200 bg-white p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <Database size={15} className="text-indigo-600" />
          <div>
            <h3 className="text-xs font-bold text-slate-900">
              {isRtl ? 'مخطط قاعدة البيانات العلائقية (3NF)' : `Visual ER Diagram · ${title}`}
            </h3>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {tables.length} tables · {relations.length} relations · {indexes.length} BTREE indexes · {normalization}
              {fusedIndustries.length > 1 ? ` · ${fusedIndustries.length} fused modules` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-amber-800">
            <Key size={10} /> PK
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-indigo-800">
            <Link2 size={10} /> FK
          </span>
        </div>
      </div>

      {/* Interactive Table Grid */}
      <div
        className={`grid gap-3 ${
          compact ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
        }`}
      >
        {tables.map(tbl => {
          const isSelected = selectedTableId === tbl.id;
          const connected = relations.some(
            r => r.fromTable === tbl.id || r.toTable === tbl.id
          );
          return (
            <button
              key={tbl.id}
              type="button"
              onClick={() => setSelectedTableId(isSelected ? null : tbl.id)}
              className={`flex flex-col overflow-hidden rounded-xl border text-start transition-all ${
                isSelected
                  ? 'border-indigo-500 ring-2 ring-indigo-500/20 shadow-sm'
                  : 'border-slate-200 hover:border-indigo-300'
              }`}
            >
              <div
                className={`flex w-full items-center justify-between gap-2 border-b px-3 py-2 ${categoryStyles[tbl.category]}`}
              >
                <span className="flex items-center gap-1.5 font-mono text-xs font-bold">
                  <Table2 size={12} />
                  {tbl.name}
                </span>
                <span className="text-[10px] font-semibold opacity-80">
                  {isRtl ? tbl.labelAr : `${tbl.fields.length} cols`}
                </span>
              </div>
              <div className="w-full divide-y divide-slate-100 bg-white">
                {tbl.fields.map(field => (
                  <div
                    key={field.name}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px]"
                  >
                    <span className="flex items-center gap-1.5 font-mono font-medium text-slate-800">
                      {field.isPk && (
                        <span className="rounded bg-amber-100 px-1 py-0.2 text-[9px] font-bold text-amber-800">
                          PK
                        </span>
                      )}
                      {field.isFk && (
                        <span className="rounded bg-indigo-100 px-1 py-0.2 text-[9px] font-bold text-indigo-800">
                          FK
                        </span>
                      )}
                      <span>{field.name}</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{field.type}</span>
                  </div>
                ))}
              </div>
              {connected && (
                <div className="w-full border-t border-slate-100 bg-slate-50/80 px-3 py-1 text-[10px] font-medium text-slate-500">
                  {relations
                    .filter(r => r.fromTable === tbl.id || r.toTable === tbl.id)
                    .map(r => `${r.fromTable}.${r.fromField} → ${r.toTable}.${r.toField} (${r.cardinality})`)
                    .slice(0, 2)
                    .join(' · ')}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Foreign-Key Edge Strip */}
      {relations.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
            Relations:
          </span>
          {relations.map((rel, idx) => (
            <span
              key={`${rel.fromTable}-${rel.toTable}-${idx}`}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10.5px] text-slate-700"
            >
              <span>{rel.fromTable}.{rel.fromField}</span>
              <ArrowRight size={10} className="text-indigo-500" />
              <span>{rel.toTable}.{rel.toField}</span>
              <span className="font-bold text-indigo-600">({rel.cardinality})</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

interface DataAndSchemaPanelProps {
  files: VirtualFiles;
  promptContext: string;
  isRtl: boolean;
  onUpdateFileContent?: (filePath: string, nextContent: string) => void;
  onOpenCodeFile?: (filePath: string) => void;
}

export function DataAndSchemaPanel({
  files,
  promptContext,
  isRtl,
  onOpenCodeFile,
}: DataAndSchemaPanelProps) {
  const [subTab, setSubTab] = useState<'er' | 'records' | 'schema'>('er');

  const blueprintData = useMemo(() => {
    const raw = files['APP_BLUEPRINT.json'];
    if (!raw) return null;
    try {
      return JSON.parse(raw) as {
        title?: string;
        currency?: string;
        sampleRecords?: Array<Record<string, unknown>>;
      };
    } catch {
      return null;
    }
  }, [files]);

  const sampleRecords = blueprintData?.sampleRecords || [];
  const schemaText = files['APP_SCHEMA.json'] || JSON.stringify(extractERModelFromSchema(files, promptContext), null, 2);

  const handleDownloadJson = () => {
    const payload = JSON.stringify(
      {
        schema: files['APP_SCHEMA.json'] ? JSON.parse(files['APP_SCHEMA.json']) : extractERModelFromSchema(files, promptContext),
        records: sampleRecords,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'app-schema-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="flex h-full flex-col overflow-hidden bg-[#F8FAFC]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <Database size={16} className="text-indigo-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {isRtl ? 'البيانات وهيكل الجداول' : 'Data & Schema Architect'}
            </h2>
            <p className="text-[11px] text-slate-500">
              {isRtl
                ? 'استعراض الجداول والعلاقات والبيانات الحية دون إعادة تحميل التطبيق'
                : 'Inspect live ER tables, 15% KSA VAT entities, and seeded rows with zero preview unmount'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            {(
              [
                { id: 'er', label: isRtl ? 'مخطط ER' : 'ER Diagram' },
                { id: 'records', label: isRtl ? `السجلات (${sampleRecords.length})` : `Records (${sampleRecords.length})` },
                { id: 'schema', label: 'APP_SCHEMA.json' },
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                  subTab === tab.id
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download size={12} />
            <span>JSON</span>
          </button>

          {onOpenCodeFile && files['APP_SCHEMA.json'] && (
            <button
              type="button"
              onClick={() => onOpenCodeFile('APP_SCHEMA.json')}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <FileCode2 size={12} />
              <span>{isRtl ? 'تحرير المخطط' : 'Hot-Edit Schema'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5">
        {subTab === 'er' && <ERDiagramPreview files={files} promptContext={promptContext} isRtl={isRtl} />}

        {subTab === 'records' && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-4 py-2.5 text-xs font-bold text-slate-700 tabular-nums">
              {sampleRecords.length > 0
                ? `Seeded Enterprise Dataset (${sampleRecords.length} rows · Currency: ${blueprintData?.currency || 'SAR'})`
                : 'Build or launch an Enterprise App to inspect seeded database rows here.'}
            </div>
            {sampleRecords.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-start text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-3 py-2 text-start">ID</th>
                      <th className="px-3 py-2 text-start">Title</th>
                      <th className="px-3 py-2 text-start">Category</th>
                      <th className="px-3 py-2 text-start">Status</th>
                      <th className="px-3 py-2 text-end">Price ({blueprintData?.currency || 'SAR'})</th>
                      <th className="px-3 py-2 text-end">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sampleRecords.slice(0, 50).map((row, idx) => (
                      <tr key={String(row.id || idx)} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{String(row.id || idx + 1)}</td>
                        <td className="px-3 py-2 font-semibold text-slate-900">{String(row.title || '—')}</td>
                        <td className="px-3 py-2 text-slate-600">{String(row.category || 'General')}</td>
                        <td className="px-3 py-2">
                          <span className="inline-flex rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700">
                            {String(row.status || 'Active')}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-end font-mono font-semibold tabular-nums text-slate-800">
                          {Number(row.price || 0).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-end font-mono tabular-nums text-slate-600">
                          {String(row.stock ?? '—')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {subTab === 'schema' && (
          <pre className="overflow-auto rounded-xl border border-slate-200 bg-white p-4 font-mono text-[11.5px] leading-relaxed text-slate-800">
            <code>{schemaText}</code>
          </pre>
        )}
      </div>
    </div>
  );
}

interface WorkflowsPanelProps {
  files: VirtualFiles;
  isRtl: boolean;
  onSimulateState?: (state: string) => void;
  onOpenCodeFile?: (filePath: string) => void;
}

const DEFAULT_FSM_STATES = [
  'DRAFT',
  'PENDING',
  'PAID',
  'PREPARING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

export function WorkflowsPanel({
  files,
  isRtl,
  onSimulateState,
  onOpenCodeFile,
}: WorkflowsPanelProps) {
  const [activeState, setActiveState] = useState<string>('PAID');
  const [simulationNote, setSimulationNote] = useState<string>('');

  const recipe = useMemo(() => {
    const raw = files['APP_RECIPE.json'] || files['APP_SCHEMA.json'];
    if (!raw) return null;
    try {
      return JSON.parse(raw) as {
        roles?: string[];
        rolesHierarchy?: Array<{
          role: string;
          tier: number;
          scopes: string[];
          approvalLimitMinor?: number;
        }>;
        workflowStates?: string[];
        stateMachines?: Array<{
          pipelineName: string;
          entity: string;
          states: string[];
        }>;
        automationRules?: Array<Record<string, unknown>>;
      };
    } catch {
      return null;
    }
  }, [files]);

  const fsmStates =
    Array.isArray(recipe?.workflowStates) && recipe.workflowStates.length > 0
      ? recipe.workflowStates
      : DEFAULT_FSM_STATES;
  const rolesHierarchy =
    Array.isArray(recipe?.rolesHierarchy) && recipe.rolesHierarchy.length > 0
      ? recipe.rolesHierarchy
      : null;
  const roles =
    Array.isArray(recipe?.roles) && recipe.roles.length > 0
      ? recipe.roles
      : ['admin', 'staff', 'customer'];
  const stateMachines =
    Array.isArray(recipe?.stateMachines) && recipe.stateMachines.length > 0
      ? recipe.stateMachines
      : [];
  const automationRules =
    Array.isArray(recipe?.automationRules) && recipe.automationRules.length > 0
      ? recipe.automationRules
      : [
          {
            id: 'rule-vat-invoice',
            trigger: 'onOrderPaid',
            action: 'issueZatcaVatInvoice(15%) + writeAuditLog',
          },
          {
            id: 'rule-low-stock',
            trigger: 'stock <= 5',
            action: 'notifyStaffAndFlagReorder',
          },
        ];

  const handleTriggerTransition = (nextState: string) => {
    setActiveState(nextState);
    onSimulateState?.(nextState);
    setSimulationNote(
      isRtl
        ? `تم اختبار انتقال حالة سير العمل إلى ${nextState} مع تسجيل الحدث في سجل التدقيق.`
        : `Simulated AppWorkflowFSM transition → ${nextState} and queued audit entry.`
    );
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="flex h-full flex-col overflow-hidden bg-[#F8FAFC]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <GitBranch size={16} className="text-indigo-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {isRtl ? 'محرك سير العمل والصلاحيات' : 'Workflows FSM & RBAC Policies'}
            </h2>
            <p className="text-[11px] text-slate-500">
              {isRtl
                ? 'آلة الحالات وقواعد الأتمتة ومصفوفة الصلاحيات'
                : 'Interactive state transitions, automation triggers, and Admin/Staff/Customer RBAC'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onOpenCodeFile && (files['workflows_fsm.js'] || files['rbac_policies.js']) && (
            <button
              type="button"
              onClick={() => onOpenCodeFile(files['workflows_fsm.js'] ? 'workflows_fsm.js' : 'rbac_policies.js')}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <FileCode2 size={12} />
              <span>Hot-Edit FSM</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
        {/* FSM Pipeline */}
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              AppWorkflowFSM Pipeline
            </h3>
            <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700">
              Current: {activeState}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {fsmStates.map((st, idx) => {
              const isCurrent = st === activeState;
              return (
                <div key={st} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleTriggerTransition(st)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-bold transition-all ${
                      isCurrent
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/60'
                    }`}
                  >
                    <Play size={10} />
                    <span>{st}</span>
                  </button>
                  {idx < fsmStates.length - 1 && (
                    <ArrowRight size={13} className="text-slate-300" />
                  )}
                </div>
              );
            })}
          </div>

          {stateMachines.length > 1 && (
            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
              {stateMachines.slice(1).map(sm => (
                <div key={sm.pipelineName} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs">
                  <span className="font-semibold text-slate-800">{sm.pipelineName}</span>
                  <span className="font-mono text-[11px] text-slate-500">{sm.states.join(' → ')}</span>
                </div>
              ))}
            </div>
          )}

          {simulationNote && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
              <span>{simulationNote}</span>
            </div>
          )}
        </section>

        {/* RBAC Role Matrix */}
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center gap-2">
            <Shield size={15} className="text-indigo-600" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              AppRBACEngine Hierarchical Permission Matrix
            </h3>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {(rolesHierarchy || roles.map(r => ({ role: r, tier: r.toLowerCase() === 'admin' ? 4 : r.toLowerCase() === 'staff' ? 2 : 1, scopes: [], approvalLimitMinor: 0 }))).map(entry => {
              const lower = entry.role.toLowerCase();
              const perms =
                entry.scopes && entry.scopes.length > 0
                  ? entry.scopes
                  : lower === 'admin'
                  ? ['ledger.read', 'ledger.write', 'invoice.issue', 'rbac.manage', 'audit.export']
                  : lower === 'staff'
                  ? ['orders.fulfill', 'inventory.update', 'invoice.view']
                  : ['catalog.browse', 'checkout.mada_applepay', 'orders.track'];
              return (
                <div key={entry.role} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold uppercase text-slate-900">{entry.role}</span>
                    <span className="font-mono text-[10px] font-semibold tabular-nums text-slate-500">
                      Tier {entry.tier} · {perms.length} scopes
                    </span>
                  </div>
                  <ul className="space-y-1">
                    {perms.map(p => (
                      <li key={p} className="font-mono text-[11px] text-slate-600">
                        • {p}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* Automation Rules */}
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">
            AppAutomationEngine Hooks
          </h3>
          <div className="space-y-2">
            {automationRules.map((rule, idx) => (
              <div
                key={String(rule.id || idx)}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
              >
                <span className="font-mono font-bold text-indigo-700">
                  when: {String(rule.trigger || rule.event || 'onUpdate')}
                </span>
                <span className="font-mono text-slate-700">
                  → {String(rule.action || rule.effect || 'syncCloudKv')}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

interface FilesExplorerPanelProps {
  files: VirtualFiles;
  selectedFilePath: string;
  onSelectFilePath: (filePath: string) => void;
  onOpenInCodeEditor: (filePath: string) => void;
  isRtl: boolean;
}

export function FilesExplorerPanel({
  files,
  selectedFilePath,
  onSelectFilePath,
  onOpenInCodeEditor,
  isRtl,
}: FilesExplorerPanelProps) {
  const orderedPaths = useMemo(() => sortVirtualPaths(Object.keys(files)), [files]);
  const activeKey =
    selectedFilePath && files[selectedFilePath]
      ? selectedFilePath
      : orderedPaths[0] || '';
  const activeContent = activeKey ? files[activeKey] || '' : '';

  const getCategory = (path: string): string => {
    if (path.endsWith('.json')) return 'Schema & Blueprint';
    if (
      /^(rbac_policies|workflows_fsm|ledger_math|ui_tree|integrations|main)\.js$/i.test(path)
    ) {
      return 'Modular AST Logic';
    }
    return 'Runtime Shell & Views';
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="flex h-full overflow-hidden bg-white">
      <div className="flex w-64 shrink-0 flex-col border-e border-slate-200 bg-[#F8FAFC]">
        <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            <FolderTree size={13} className="text-indigo-600" />
            AST &amp; Project Files
          </span>
          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-600 ring-1 ring-slate-200">
            {orderedPaths.length}
          </span>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {orderedPaths.length === 0 ? (
            <p className="p-3 text-xs text-slate-400">No project files generated yet.</p>
          ) : (
            orderedPaths.map(filePath => {
              const active = filePath === activeKey;
              const content = files[filePath] || '';
              const lines = content ? content.split('\n').length : 0;
              return (
                <button
                  key={filePath}
                  type="button"
                  onClick={() => onSelectFilePath(filePath)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start text-xs transition-colors ${
                    active
                      ? 'bg-indigo-50 font-bold text-indigo-700 ring-1 ring-indigo-200'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <FileCode2 size={13} className={active ? 'text-indigo-600' : 'text-slate-400'} />
                    <span className="truncate font-mono text-[11.5px]">{filePath}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-slate-400">
                    {lines}L
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Layers size={14} className="text-indigo-600" />
            <span className="font-mono text-xs font-bold text-slate-900">
              {activeKey || 'No file selected'}
            </span>
            {activeKey && (
              <span className="rounded bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-500 ring-1 ring-slate-200">
                {getCategory(activeKey)} · {activeContent.length} bytes
              </span>
            )}
          </div>

          {activeKey && (
            <button
              type="button"
              onClick={() => onOpenInCodeEditor(activeKey)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-indigo-700"
            >
              <span>Edit &amp; Hot-Reload</span>
              <ArrowRight size={12} />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-auto p-4 font-mono text-[11.5px] leading-relaxed text-slate-800">
          {activeContent ? (
            <pre className="whitespace-pre-wrap break-words">{activeContent}</pre>
          ) : (
            <p className="text-slate-400">
              // Build an Enterprise App to inspect modular AST files (APP_SCHEMA.json, rbac_policies.js, workflows_fsm.js, ledger_math.js, ui_tree.js, integrations.js, main.js).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
