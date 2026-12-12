import { useId, useMemo, useState } from 'react'
import { ChevronDown, Info, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { describeCron } from '@/lib/cron-description'
import {
  ADVANCED_GROUPS,
  advancedFields,
  advancedGroupFields,
  basicFields,
  groupFieldsForLayout,
  isFieldEnabled,
  type FieldLayoutItem,
} from '@/lib/process-fields'
import { cn } from '@/lib/utils'
import { isWideField, type ProcessFieldSpec } from '@/lib/process-fields'
import type { TemplateValues } from '@/types/template'

interface ProcessFormProps {
  /** Sparse map of PM2 option keys to values; missing keys are untouched. */
  values: TemplateValues
  errors?: Record<string, string>
  onChange: (key: string, value: unknown) => void
}

function typeTag(spec: ProcessFieldSpec): string {
  return spec.type.toUpperCase()
}

/** Cron syntax reference shown behind the Schedule field's info icon. */
const CRON_FIELD_REFERENCE = [
  { field: 'minute', values: '0–59', example: '*/5' },
  { field: 'hour', values: '0–23', example: '2' },
  { field: 'day of month', values: '1–31', example: '*' },
  { field: 'month', values: '1–12', example: '*' },
  { field: 'day of week', values: '0–6 (Sunday = 0)', example: '*' },
] as const

function CronFieldsHelp() {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type='button'
            variant='ghost'
            size='icon-xs'
            className='-my-1 size-5 text-muted-foreground hover:text-foreground'
            aria-label='Cron schedule field reference'
            title='Cron schedule field reference'
          />
        }
      >
        <Info className='size-3.5' strokeWidth={2} />
      </PopoverTrigger>
      <PopoverContent
        align='start'
        className='w-88 max-w-[calc(100vw-2rem)] gap-0 p-3'
      >
        <PopoverHeader className='gap-0.5'>
          <PopoverTitle className='text-xs font-medium tracking-tight'>
            Cron schedule fields
          </PopoverTitle>
          <PopoverDescription className='text-[11px] text-pretty'>
            Five fields, left to right:
          </PopoverDescription>
        </PopoverHeader>

        <Table containerClassName='overflow-visible' className='mt-2 text-[11px]'>
          <TableHeader>
            <TableRow className='border-border/60 hover:bg-transparent'>
              <TableHead className='h-auto px-0 pt-0 pb-1.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase'>
                Field
              </TableHead>
              <TableHead className='h-auto px-2 pt-0 pb-1.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase'>
                Values
              </TableHead>
              <TableHead className='h-auto px-0 pt-0 pb-1.5 text-right text-[10px] font-medium tracking-wider text-muted-foreground uppercase'>
                e.g.
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {CRON_FIELD_REFERENCE.map((row) => (
              <TableRow key={row.field} className='border-border/60 hover:bg-muted/40'>
                <TableCell className='px-0 py-1.5 whitespace-normal'>
                  {row.field}
                </TableCell>
                <TableCell className='px-2 py-1.5 whitespace-normal text-muted-foreground'>
                  {row.values}
                </TableCell>
                <TableCell className='px-0 py-1.5 text-right'>
                  <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] ring-1 ring-border/60'>
                    {row.example}
                  </code>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <p className='mt-2 text-[11px] text-muted-foreground'>
          <code className='rounded bg-muted px-1 py-0.5 font-mono text-[10px] ring-1 ring-border/60'>
            *
          </code>{' '}
          matches every value in that field — every minute, every hour, every day.
        </p>

        <p className='mt-2 flex flex-wrap items-center gap-1.5 rounded-lg bg-muted/60 px-2.5 py-2 text-[11px] text-muted-foreground ring-1 ring-border/50'>
          <code className='font-mono text-foreground/80'>0 2 * * *</code>
          <span aria-hidden='true' className='text-muted-foreground/50'>
            →
          </span>
          <span className='text-pretty'>runs daily at 2:00 AM</span>
        </p>
      </PopoverContent>
    </Popover>
  )
}

// ---------------------------------------------------------------------------
// Value controls
// ---------------------------------------------------------------------------

function TagInput({
  id,
  spec,
  value,
  disabled,
  invalid,
  onChange,
}: {
  id: string
  spec: ProcessFieldSpec
  value: unknown
  disabled: boolean
  invalid: boolean
  onChange: (value: string[]) => void
}) {
  const tags = Array.isArray(value) ? (value as string[]) : []
  const [draft, setDraft] = useState('')
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editDraft, setEditDraft] = useState('')

  const commit = () => {
    const next = draft.trim()
    if (next === '') return
    onChange([...tags, next])
    setDraft('')
  }

  const removeAt = (index: number) => onChange(tags.filter((_, i) => i !== index))

  const startEdit = (index: number) => {
    setEditingIndex(index)
    setEditDraft(tags[index])
  }

  const commitEdit = () => {
    if (editingIndex === null) return
    const next = editDraft.trim()
    onChange(
      next === ''
        ? tags.filter((_, i) => i !== editingIndex)
        : tags.map((tag, i) => (i === editingIndex ? next : tag)),
    )
    setEditingIndex(null)
    setEditDraft('')
  }

  const cancelEdit = () => {
    setEditingIndex(null)
    setEditDraft('')
  }

  return (
    <div className={cn(disabled && 'opacity-60')}>
      <div className='flex gap-2'>
        <Input
          id={id}
          className='font-mono text-xs'
          value={draft}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          placeholder={spec.placeholder}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commit()
            } else if (event.key === 'Backspace' && draft === '' && tags.length > 0) {
              removeAt(tags.length - 1)
            }
          }}
        />
        <Button
          type='button'
          variant='outline'
          size='icon'
          disabled={disabled || draft.trim() === ''}
          aria-label={`Add to ${spec.key}`}
          onClick={commit}
        >
          <Plus strokeWidth={2} />
        </Button>
      </div>
      {tags.length > 0 && (
        <div className='mt-2 flex flex-wrap gap-1.5'>
          {tags.map((tag, index) =>
            index === editingIndex ? (
              <Input
                key={`edit-${index}`}
                className='h-9 w-full px-1.5 font-mono text-[11px] sm:w-32 lg:h-6'
                value={editDraft}
                aria-label={`Edit ${spec.key} value`}
                ref={(element) => {
                  if (element) {
                    element.focus()
                    element.select()
                  }
                }}
                onChange={(event) => setEditDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    commitEdit()
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    cancelEdit()
                  }
                }}
                onBlur={commitEdit}
              />
            ) : (
              <span
                key={`${tag}-${index}`}
                className='inline-flex items-center gap-1 rounded-md border bg-muted/40 py-0.5 pr-1 pl-2 font-mono text-[11px]'
              >
                <button
                  type='button'
                  disabled={disabled}
                  aria-label={`Edit ${tag}`}
                  title='Click to edit'
                  className='rounded-sm transition-colors hover:text-foreground disabled:pointer-events-none'
                  onClick={() => startEdit(index)}
                >
                  {tag}
                </button>
                <button
                  type='button'
                  disabled={disabled}
                  aria-label={`Remove ${tag}`}
                  className='rounded-sm p-1 text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none'
                  onClick={() => removeAt(index)}
                >
                  <X className='size-3' strokeWidth={2} />
                </button>
              </span>
            ),
          )}
        </div>
      )}
    </div>
  )
}

type EnvRow = { key: string; value: string }

function rowsFromObject(value: unknown): EnvRow[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return []
  return Object.entries(value as Record<string, unknown>).map(([key, entry]) => ({
    key,
    value: entry === null || entry === undefined ? '' : String(entry),
  }))
}

function rowsToObject(rows: EnvRow[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const row of rows) {
    const key = row.key.trim()
    if (key === '') continue
    out[key] = row.value
  }
  return out
}

function KeyValueEditor({
  labelledBy,
  value,
  disabled,
  onChange,
}: {
  labelledBy?: string
  value: unknown
  disabled: boolean
  onChange: (value: Record<string, string>) => void
}) {
  const serialized = JSON.stringify(value ?? {})
  const [rows, setRows] = useState<EnvRow[]>(() => rowsFromObject(value))
  const [synced, setSynced] = useState(serialized)

  // Adjust state during render (React's documented pattern) instead of an
  // effect: reseed only when the incoming object no longer matches what the
  // local rows produce, so blank in-progress rows survive while typing.
  if (synced !== serialized) {
    setSynced(serialized)
    if (JSON.stringify(rowsToObject(rows)) !== serialized) {
      setRows(rowsFromObject(value))
    }
  }

  const update = (next: EnvRow[]) => {
    setRows(next)
    onChange(rowsToObject(next))
  }

  return (
    <div
      role='group'
      aria-labelledby={labelledBy}
      className={cn('space-y-2', disabled && 'opacity-60')}
    >
      {rows.map((row, index) => (
        <div key={index} className='flex flex-col gap-2 sm:flex-row'>
          <Input
            className='font-mono text-xs'
            placeholder='KEY'
            disabled={disabled}
            value={row.key}
            onChange={(event) =>
              update(rows.map((r, i) => (i === index ? { ...r, key: event.target.value } : r)))
            }
          />
          <Input
            className='font-mono text-xs'
            placeholder='value'
            disabled={disabled}
            value={row.value}
            onChange={(event) =>
              update(rows.map((r, i) => (i === index ? { ...r, value: event.target.value } : r)))
            }
          />
          <Button
            type='button'
            variant='outline'
            size='icon'
            className='self-end sm:self-auto'
            disabled={disabled}
            aria-label='Remove variable'
            onClick={() => update(rows.filter((_, i) => i !== index))}
          >
            <X strokeWidth={2} />
          </Button>
        </div>
      ))}
      <Button
        type='button'
        variant='outline'
        size='sm'
        disabled={disabled}
        onClick={() => update([...rows, { key: '', value: '' }])}
      >
        <Plus strokeWidth={2} />
        Add variable
      </Button>
    </div>
  )
}

function FieldControl({
  id,
  labelledBy,
  spec,
  value,
  disabled,
  invalid,
  onChange,
}: {
  id: string
  labelledBy?: string
  spec: ProcessFieldSpec
  value: unknown
  disabled: boolean
  invalid: boolean
  onChange: (value: unknown) => void
}) {
  if (spec.type === 'boolean') {
    const resting = spec.defaultValue === true
    const checked = value === undefined ? resting : value === true || value === 'true'
    return (
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onCheckedChange={(next) => onChange(next === true)}
      />
    )
  }

  if (spec.select && spec.options) {
    return (
      <Select
        value={typeof value === 'string' ? value : ''}
        onValueChange={(next) => onChange(next ?? '')}
      >
        <SelectTrigger
          id={id}
          className='w-full'
          disabled={disabled}
          aria-invalid={invalid || undefined}
        >
          <SelectValue placeholder='Select a value' />
        </SelectTrigger>
        <SelectContent>
          {spec.options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }

  if (spec.combobox && spec.options) {
    const listId = `${id}-list`
    const uppercase = spec.format === 'uppercase'
    return (
      <>
        <Input
          id={id}
          className={cn('font-mono text-xs', uppercase && 'uppercase')}
          list={listId}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          autoCapitalize={uppercase ? 'characters' : undefined}
          autoCorrect={uppercase ? 'off' : undefined}
          spellCheck={uppercase ? false : undefined}
          placeholder={spec.placeholder}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) =>
            onChange(uppercase ? event.target.value.toUpperCase() : event.target.value)
          }
        />
        <datalist id={listId}>
          {spec.options.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
      </>
    )
  }

  if (spec.type === 'array') {
    return (
      <TagInput
        id={id}
        spec={spec}
        value={value}
        disabled={disabled}
        invalid={invalid}
        onChange={onChange}
      />
    )
  }

  if (spec.type === 'object') {
    return (
      <KeyValueEditor
        labelledBy={labelledBy}
        value={value}
        disabled={disabled}
        onChange={onChange}
      />
    )
  }

  const isNumeric = spec.type === 'number' || spec.type === 'duration'
  const uppercase = spec.format === 'uppercase'
  return (
    <Input
      id={id}
      className={cn('font-mono text-xs', uppercase && 'uppercase')}
      type='text'
      inputMode={isNumeric ? 'numeric' : undefined}
      disabled={disabled}
      aria-invalid={invalid || undefined}
      autoCapitalize={uppercase ? 'characters' : undefined}
      autoCorrect={uppercase ? 'off' : undefined}
      spellCheck={uppercase ? false : undefined}
      placeholder={spec.placeholder}
      value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
      onChange={(event) =>
        onChange(uppercase ? event.target.value.toUpperCase() : event.target.value)
      }
    />
  )
}

function ProcessField({
  spec,
  value,
  error,
  values,
  onChange,
}: {
  spec: ProcessFieldSpec
  value: unknown
  error: string | undefined
  values: TemplateValues
  onChange: (value: unknown) => void
}) {
  const fieldId = useId()
  const labelId = `${fieldId}-label`
  const isGrouped = spec.type === 'object'
  const disabled = !isFieldEnabled(spec, values)
  const hintVisible = spec.hint !== undefined && (spec.enabledWhen === undefined || disabled)
  const invalid = !!error
  // Cron expressions get an inline translation beside the input ("Every 5
  // minutes", "At 10:00 AM, only on Sunday and Saturday").
  const cron = spec.key === 'cron_restart' ? describeCron(value) : null

  return (
    <Field data-disabled={disabled}>
      <div className='flex items-center justify-between gap-2'>
        <span className='flex min-w-0 items-center gap-1'>
          <FieldLabel
            id={labelId}
            htmlFor={isGrouped ? undefined : fieldId}
            className='text-muted-foreground'
          >
            {spec.label}
            {spec.required && <span className='text-destructive'>*</span>}
          </FieldLabel>
          {spec.key === 'cron_restart' && <CronFieldsHelp />}
        </span>
        <span className='text-[10px] tracking-wide text-muted-foreground uppercase'>
          {typeTag(spec)}
        </span>
      </div>
      {cron ? (
        // The field spans both form columns: the input and its translation
        // each take one column. The grid keeps both columns reserved, so the
        // input does not resize when the translation appears.
        <div className='grid gap-2 sm:grid-cols-2 sm:items-center sm:gap-4'>
          <div className='min-w-0'>
            <FieldControl
              id={fieldId}
              labelledBy={labelId}
              spec={spec}
              value={value}
              disabled={disabled}
              invalid={invalid}
              onChange={onChange}
            />
          </div>
          {cron.status !== 'empty' && (
            <p
              className={cn(
                'min-w-0 wrap-break-words text-[11px]',
                cron.status === 'invalid' ? 'text-destructive' : 'text-muted-foreground',
              )}
            >
              {cron.status === 'valid' ? cron.text : 'Unrecognized cron expression'}
            </p>
          )}
        </div>
      ) : (
        <FieldControl
          id={fieldId}
          labelledBy={labelId}
          spec={spec}
          value={value}
          disabled={disabled}
          invalid={invalid}
          onChange={onChange}
        />
      )}
      {hintVisible && <p className='text-[11px] text-muted-foreground'>{spec.hint}</p>}
      <FieldError errors={[error ? { message: error } : undefined]} />
    </Field>
  )
}

/**
 * Renders the process configuration as two cards (Basic and Advanced) from the
 * master field list. Process registration and template editing share this
 * component; validation and submission stay with the page that owns them.
 */
export function ProcessForm({ values, errors = {}, onChange }: ProcessFormProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false)

  const hasAdvancedError = useMemo(
    () => advancedFields().some((spec) => errors[spec.key] !== undefined),
    [errors],
  )
  const advancedExpanded = advancedOpen || hasAdvancedError

  const renderField = (spec: ProcessFieldSpec) => (
    <div key={spec.key} className={cn(isWideField(spec) && 'sm:col-span-2')}>
      <ProcessField
        spec={spec}
        value={values[spec.key]}
        error={errors[spec.key]}
        values={values}
        onChange={(next) => onChange(spec.key, next)}
      />
    </div>
  )

  // A paired group (e.g. Auto Restart + Autostart) shares one outer grid cell
  // and splits it into a two-column inner grid. Each field keeps its own hint
  // under its control, so the copy cannot be read as describing both.
  const renderLayoutItem = (item: FieldLayoutItem) => {
    if (item.fields.length === 1) return renderField(item.fields[0])

    const [first, second] = item.fields
    const spansTwo = item.fields.some(isWideField)
    return (
      <div key={first.key} className={cn(spansTwo && 'sm:col-span-2')}>
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          {renderField(first)}
          {renderField(second)}
        </div>
      </div>
    )
  }

  return (
    <div className='space-y-4'>
      <Card>
        <CardHeader>
          <CardTitle>Basic</CardTitle>
          <CardDescription>
            Identity, runtime and execution settings for the process.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            {groupFieldsForLayout(basicFields()).map(renderLayoutItem)}
          </div>
        </CardContent>
      </Card>

      <Card>
        <Collapsible open={advancedExpanded} onOpenChange={setAdvancedOpen}>
          <CardHeader>
            <div className='flex items-start justify-between gap-2'>
              <div className='space-y-1.5'>
                <CardTitle>Advanced</CardTitle>
                <CardDescription>
                  Stability, scheduling and recovery. Leave blank to use agent defaults.
                </CardDescription>
              </div>
              <CollapsibleTrigger
                render={
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon-sm'
                    aria-label='Toggle advanced settings'
                    title='Toggle advanced settings'
                  />
                }
              >
                <ChevronDown
                  strokeWidth={2}
                  className={cn('transition-transform', advancedExpanded && 'rotate-180')}
                />
              </CollapsibleTrigger>
            </div>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className='space-y-6'>
              {ADVANCED_GROUPS.map((group) => (
                <div key={group.id}>
                  <div className='mb-3 space-y-1.5'>
                    <div className='flex items-center gap-3'>
                      <span className='text-[10px] font-medium tracking-wide text-muted-foreground uppercase'>
                        {group.label}
                      </span>
                      <Separator className='flex-1' />
                    </div>
                    <p className='text-xs text-muted-foreground'>{group.description}</p>
                  </div>
                  <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                    {groupFieldsForLayout(advancedGroupFields(group.id)).map(renderLayoutItem)}
                  </div>
                </div>
              ))}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </div>
  )
}
