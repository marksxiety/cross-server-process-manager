import { describe, expect, it } from 'vitest'
import {
  ADVANCED_GROUPS,
  ALLOWED_FIELD_KEYS,
  PROCESS_FIELDS,
  REQUIRED_FIELD_KEYS,
  advancedGroupFields,
  applyScheduleAutostart,
  basicFields,
  catalogField,
  clearDisabledValues,
  createDefaultValues,
  groupFieldsForLayout,
  isFieldEnabled,
  isWideField,
  validateRegisterValues,
} from '@/lib/process-fields'

describe('process field catalog', () => {
  it('defines every key at most once', () => {
    const keys = PROCESS_FIELDS.map((field) => field.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('derives the allowed key set from the catalog', () => {
    expect(ALLOWED_FIELD_KEYS.size).toBe(PROCESS_FIELDS.length)
    expect(ALLOWED_FIELD_KEYS.has('script')).toBe(true)
    expect(ALLOWED_FIELD_KEYS.has('kill_timeout')).toBe(true)
    expect(ALLOWED_FIELD_KEYS.has('targetOs')).toBe(false)
    expect(ALLOWED_FIELD_KEYS.has('increment_var')).toBe(false)
  })

  it('marks the agent-required fields as required', () => {
    expect([...REQUIRED_FIELD_KEYS].sort()).toEqual(['cwd', 'interpreter', 'name', 'script'])
  })

  it('places fields in the specified basic and advanced groups', () => {
    expect(basicFields().map((field) => field.key)).toEqual([
      'name',
      'namespace',
      'cwd',
      'interpreter',
      'script',
      'args',
      'env',
    ])

    expect(ADVANCED_GROUPS.map((group) => group.id)).toEqual([
      'restart',
      'schedule',
      'resources',
      'watch',
      'overrides',
      'scaling',
    ])

    expect(advancedGroupFields('restart').map((field) => field.key)).toEqual([
      'autorestart',
      'autostart',
      'max_restarts',
      'min_uptime',
      'restart_delay',
    ])
    expect(advancedGroupFields('scaling').map((field) => field.key)).toEqual([
      'exec_mode',
      'instances',
    ])
    expect(advancedGroupFields('overrides').map((field) => field.key)).toEqual([
      'interpreter_args',
      'windowsHide',
    ])
  })

  it('uses neutral, language-agnostic placeholders', () => {
    const fields = PROCESS_FIELDS.map((field) => `${field.placeholder ?? ''} ${field.hint ?? ''}`).join(' ')
    expect(fields).not.toMatch(/NODE_ENV|--env-file|--port|node\.exe|index\.js/i)
    expect(catalogField('interpreter')?.placeholder).toBe('C:/path/to/interpreter or none')
  })

  it('describes Auto Restart and Autostart with their own hint', () => {
    const autoRestart = catalogField('autorestart')?.hint
    const autostart = catalogField('autostart')?.hint

    expect(autoRestart).toBeTruthy()
    expect(autostart).toBeTruthy()
    expect(autoRestart).not.toBe(autostart)
  })

  it('exposes the catalog types', () => {
    expect(catalogField('env')?.type).toBe('object')
    expect(catalogField('args')?.type).toBe('array')
    expect(catalogField('autorestart')?.type).toBe('boolean')
    expect(catalogField('min_uptime')?.type).toBe('duration')
    expect(catalogField('kill_timeout')?.type).toBe('duration')
    expect(catalogField('watch_delay')?.type).toBe('duration')
    expect(catalogField('script')?.required).toBe(true)
    expect(catalogField('not-a-field')).toBeUndefined()
  })

  it('flags fields that need the full row width', () => {
    expect(isWideField(catalogField('script')!)).toBe(true)
    expect(isWideField(catalogField('cwd')!)).toBe(true)
    expect(isWideField(catalogField('interpreter')!)).toBe(true)
    expect(isWideField(catalogField('cron_restart')!)).toBe(true)
    expect(isWideField(catalogField('args')!)).toBe(true)
    expect(isWideField(catalogField('env')!)).toBe(true)
    expect(isWideField(catalogField('name')!)).toBe(false)
    expect(isWideField(catalogField('max_restarts')!)).toBe(false)
    expect(isWideField(catalogField('windowsHide')!)).toBe(false)
  })

  it('dims dependent fields until their toggle is set', () => {
    const ignoreWatch = catalogField('ignore_watch')!
    const watchDelay = catalogField('watch_delay')!
    const instances = catalogField('instances')!

    expect(isFieldEnabled(ignoreWatch, {})).toBe(false)
    expect(isFieldEnabled(ignoreWatch, { watch: true })).toBe(true)
    expect(isFieldEnabled(watchDelay, { watch: true })).toBe(true)
    expect(isFieldEnabled(instances, { exec_mode: 'fork' })).toBe(false)
    expect(isFieldEnabled(instances, { exec_mode: 'cluster' })).toBe(true)
  })

  it('falls back to the toggle default while the user has not touched it', () => {
    const maxRestarts = catalogField('max_restarts')!
    const minUptime = catalogField('min_uptime')!
    const restartDelay = catalogField('restart_delay')!
    const cronRestart = catalogField('cron_restart')!

    // autorestart defaults to on: restart tuning is enabled. The schedule is
    // independent of autorestart and always available.
    expect(isFieldEnabled(maxRestarts, {})).toBe(true)
    expect(isFieldEnabled(minUptime, {})).toBe(true)
    expect(isFieldEnabled(restartDelay, {})).toBe(true)
    expect(isFieldEnabled(cronRestart, {})).toBe(true)

    expect(isFieldEnabled(maxRestarts, { autorestart: false })).toBe(false)
    expect(isFieldEnabled(minUptime, { autorestart: false })).toBe(false)
    expect(isFieldEnabled(restartDelay, { autorestart: false })).toBe(false)
    expect(isFieldEnabled(cronRestart, { autorestart: false })).toBe(true)
  })
})

describe('groupFieldsForLayout', () => {
  it('pairs Auto Restart and Autostart into one outer cell', () => {
    const items = groupFieldsForLayout(advancedGroupFields('restart'))

    expect(items.map((item) => item.fields.map((field) => field.key))).toEqual([
      ['autorestart', 'autostart'],
      ['max_restarts'],
      ['min_uptime'],
      ['restart_delay'],
    ])
  })

  it('leaves a group without pairs as one field per cell', () => {
    const items = groupFieldsForLayout(basicFields())

    expect(items.every((item) => item.fields.length === 1)).toBe(true)
    expect(items.map((item) => item.fields[0].key)).toEqual(
      basicFields().map((field) => field.key),
    )
  })

  it('ignores a pair on the last field', () => {
    const fields = [
      catalogField('name')!,
      { ...catalogField('script')!, pairWithNext: true },
    ]

    expect(
      groupFieldsForLayout(fields).map((item) => item.fields.map((field) => field.key)),
    ).toEqual([['name'], ['script']])
  })
})

describe('createDefaultValues', () => {
  it('seeds every real default so the form, preview and PM2 agree', () => {
    expect(createDefaultValues()).toEqual({
      autorestart: true,
      autostart: true,
      // Deliberately 5; PM2's own runtime default is 16.
      max_restarts: 5,
      min_uptime: 1000,
      restart_delay: 0,
      kill_timeout: 1600,
      watch: false,
      watch_delay: 0,
      windowsHide: true,
      exec_mode: 'fork',
      instances: 1,
    })
  })
})

describe('clearDisabledValues', () => {
  it('drops values whose enabling condition is not met', () => {
    expect(
      clearDisabledValues({ autorestart: false, max_restarts: 5, cron_restart: '*/5 * * * *' }),
    ).toEqual({ autorestart: false, cron_restart: '*/5 * * * *' })
  })

  it('treats an untouched toggle as its default', () => {
    expect(clearDisabledValues({ max_restarts: 5 })).toEqual({ max_restarts: 5 })
    expect(clearDisabledValues({ cron_restart: '*/5 * * * *' })).toEqual({
      cron_restart: '*/5 * * * *',
    })
  })

  it('keeps enabled values and unknown keys', () => {
    expect(clearDisabledValues({ custom_flag: '1', autorestart: true, max_restarts: 5 })).toEqual({
      custom_flag: '1',
      autorestart: true,
      max_restarts: 5,
    })
  })

  it('does not mutate its input', () => {
    const values = { autorestart: false, max_restarts: 5 }
    clearDisabledValues(values)
    expect(values).toEqual({ autorestart: false, max_restarts: 5 })
  })
})

describe('applyScheduleAutostart', () => {
  it('registers a scheduled job idle by default', () => {
    expect(applyScheduleAutostart({ cron_restart: '*/5 * * * *' }, new Set())).toEqual({
      cron_restart: '*/5 * * * *',
      autostart: false,
    })
  })

  it('starts immediately when there is no schedule', () => {
    expect(applyScheduleAutostart({ cron_restart: '' }, new Set())).toEqual({
      cron_restart: '',
      autostart: true,
    })
    expect(applyScheduleAutostart({}, new Set())).toEqual({ autostart: true })
  })

  it('never overrides a value the user set by hand', () => {
    expect(
      applyScheduleAutostart({ cron_restart: '*/5 * * * *', autostart: true }, new Set(['autostart'])),
    ).toEqual({ cron_restart: '*/5 * * * *', autostart: true })
  })
})

describe('validateRegisterValues', () => {
  it('reports missing required fields', () => {
    const errors = validateRegisterValues({ name: 'app' })
    expect(errors).toMatchObject({
      cwd: 'This field is required',
      interpreter: 'This field is required',
      script: 'This field is required',
    })
  })

  it('accepts "max" for instances but rejects zero and non-numbers', () => {
    const base = {
      name: 'app',
      cwd: 'C:/app',
      interpreter: 'none',
      script: 'app.exe',
      exec_mode: 'cluster',
    }

    expect(validateRegisterValues({ ...base, instances: 'max' })).toEqual({})
    expect(validateRegisterValues({ ...base, instances: '0' }).instances).toBe(
      'Must be a positive integer or "max"',
    )
    expect(validateRegisterValues({ ...base, instances: 'many' }).instances).toBe('Must be a number')
  })

  it('requires max_restarts to be an integer of at least 1', () => {
    const base = { name: 'app', cwd: 'C:/app', interpreter: 'none', script: 'app.exe' }
    const message = 'Must be an integer of at least 1'

    expect(validateRegisterValues({ ...base, max_restarts: 0 }).max_restarts).toBe(message)
    expect(validateRegisterValues({ ...base, max_restarts: -2 }).max_restarts).toBe(message)
    expect(validateRegisterValues({ ...base, max_restarts: 2.5 }).max_restarts).toBe(message)
    expect(validateRegisterValues({ ...base, max_restarts: 5 })).toEqual({})
    expect(validateRegisterValues({ ...base, max_restarts: 'many' }).max_restarts).toBe('Must be a number')
  })

  it('skips fields disabled by their enabling rule', () => {
    const base = { name: 'app', cwd: 'C:/app', interpreter: 'none', script: 'app.exe' }

    // autorestart defaults to on, so an invalid restart delay is reported...
    expect(validateRegisterValues({ ...base, restart_delay: 'soon' }).restart_delay).toBe(
      'Must be a number of milliseconds or a duration like 10s',
    )
    // ...and ignored once autorestart is switched off.
    expect(
      validateRegisterValues({ ...base, autorestart: false, restart_delay: 'soon' }),
    ).toEqual({})
  })

  it('accepts duration strings and milliseconds', () => {
    const base = { name: 'app', cwd: 'C:/app', interpreter: 'none', script: 'app.exe' }
    expect(validateRegisterValues({ ...base, min_uptime: '10s' })).toEqual({})
    expect(validateRegisterValues({ ...base, kill_timeout: 5000 })).toEqual({})
    expect(validateRegisterValues({ ...base, restart_delay: 'soon' }).restart_delay).toBe(
      'Must be a number of milliseconds or a duration like 10s',
    )
  })

  it('rejects an unrecognized cron expression regardless of autorestart', () => {
    const base = {
      name: 'app',
      cwd: 'C:/app',
      interpreter: 'none',
      script: 'app.exe',
      autorestart: false,
    }

    expect(validateRegisterValues({ ...base, cron_restart: '*/5 * * * *' })).toEqual({})
    expect(validateRegisterValues({ ...base, cron_restart: 'not-a-cron' }).cron_restart).toBe(
      'Unrecognized cron expression',
    )
    // Empty is allowed.
    expect(validateRegisterValues({ ...base })).toEqual({})
    // The schedule no longer depends on autorestart.
    expect(
      validateRegisterValues({
        name: 'app',
        cwd: 'C:/app',
        interpreter: 'none',
        script: 'app.exe',
        autorestart: true,
        cron_restart: 'not-a-cron',
      }).cron_restart,
    ).toBe('Unrecognized cron expression')
  })

  it('rejects non-string env values', () => {
    const errors = validateRegisterValues({
      name: 'app',
      cwd: 'C:/app',
      interpreter: 'none',
      script: 'app.exe',
      env: { PORT: 3000 },
    })
    expect(errors.env).toBe('Every value must be a string')
  })
})
