import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CircleHelp,
  CirclePlus,
  Gauge,
  Lightbulb,
  Plus,
  RotateCcw,
  Trash2,
  Zap,
} from 'lucide-react';
import { type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

type Level = 'BAJO' | 'MEDIO' | 'ALTO';

type FormValues = {
  name: string;
  power: string;
  hours: string;
  days: string;
  price: string;
};

type CalculationResult = {
  name: string;
  power: number;
  hours: number;
  days: number;
  consumption: number;
  cost: number;
  level: Level;
};

type Appliance = CalculationResult & { id: number };

type FormErrors = Partial<Record<keyof FormValues, string>>;

const queryClient = new QueryClient();

const defaultForm: FormValues = {
  name: 'Aire acondicionado',
  power: '1200',
  hours: '5',
  days: '22',
  price: '0.18',
};

const emptyForm: FormValues = {
  name: '',
  power: '',
  hours: '',
  days: '',
  price: '',
};

const initialAppliances: Appliance[] = [
  {
    id: 1,
    name: 'Refrigerador',
    power: 150,
    hours: 24,
    days: 30,
    consumption: 108,
    cost: 19.44,
    level: 'MEDIO',
  },
  {
    id: 2,
    name: 'Computadora de estudio',
    power: 90,
    hours: 6,
    days: 24,
    consumption: 12.96,
    cost: 2.33,
    level: 'BAJO',
  },
  {
    id: 3,
    name: 'Cafetera',
    power: 1000,
    hours: 0.4,
    days: 20,
    consumption: 8,
    cost: 1.44,
    level: 'BAJO',
  },
];

const moneyFormatter = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatMoney(value: number) {
  return `$ ${moneyFormatter.format(value)}`;
}

function formatNumber(value: number) {
  return numberFormatter.format(value);
}

function getLevel(consumption: number): Level {
  if (consumption < 100) return 'BAJO';
  if (consumption < 300) return 'MEDIO';
  return 'ALTO';
}

function calculateValues(values: FormValues): CalculationResult {
  const power = Number(values.power);
  const hours = Number(values.hours);
  const days = Number(values.days);
  const price = Number(values.price);
  const consumption = (power / 1000) * hours * days;

  return {
    name: values.name.trim(),
    power,
    hours,
    days,
    consumption,
    cost: consumption * price,
    level: getLevel(consumption),
  };
}

function initialPreview(): CalculationResult {
  return calculateValues(defaultForm);
}

function validateForm(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  const fields: Array<keyof FormValues> = ['power', 'hours', 'days', 'price'];

  if (!values.name.trim()) {
    errors.name = 'Escribe un nombre para identificarlo.';
  }

  fields.forEach((field) => {
    if (!values[field].trim()) {
      errors[field] = 'Este campo es obligatorio.';
    } else if (!Number.isFinite(Number(values[field])) || Number(values[field]) < 0) {
      errors[field] = 'Ingresa un número igual o mayor a 0.';
    }
  });

  return errors;
}

function levelClass(level: Level) {
  return level === 'MEDIO' ? 'medium' : level === 'ALTO' ? 'high' : '';
}

function FormField({
  id,
  label,
  hint,
  value,
  onChange,
  type = 'number',
  suffix,
  error,
}: {
  id: keyof FormValues;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'number';
  suffix?: string;
  error?: string;
}) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
        <span>{hint}</span>
      </label>
      <div className="input-wrap">
        <input
          id={id}
          className={`energy-input ${suffix ? 'with-suffix' : ''} ${error ? 'invalid' : ''}`}
          data-testid={`input-${id}`}
          type={type}
          inputMode={type === 'number' ? 'decimal' : undefined}
          min={type === 'number' ? '0' : undefined}
          step={type === 'number' ? 'any' : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {suffix ? <span className="input-suffix">{suffix}</span> : null}
      </div>
      {error ? (
        <span className="field-error" id={`${id}-error`} data-testid={`error-${id}`}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

function LevelPill({ level }: { level: Level }) {
  return (
    <span className={`level-pill ${levelClass(level)}`} data-testid={`status-level-${level.toLowerCase()}`}>
      <Gauge size={12} strokeWidth={2.2} />
      {level}
    </span>
  );
}

function CalculatorHome() {
  const [form, setForm] = useState<FormValues>(defaultForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [preview, setPreview] = useState<CalculationResult | null>(initialPreview);
  const [appliances, setAppliances] = useState<Appliance[]>(initialAppliances);
  const [notice, setNotice] = useState('');

  const totals = useMemo(
    () =>
      appliances.reduce(
        (accumulator, appliance) => ({
          consumption: accumulator.consumption + appliance.consumption,
          cost: accumulator.cost + appliance.cost,
        }),
        { consumption: 0, cost: 0 },
      ),
    [appliances],
  );

  const updateField = (field: keyof FormValues, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
    if (notice) setNotice('');
  };

  const getValidCalculation = () => {
    const nextErrors = validateForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setNotice('');
      return null;
    }
    return calculateValues(form);
  };

  const handleCalculate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = getValidCalculation();
    if (!result) return;
    setPreview(result);
    setNotice('Cálculo actualizado. Ya puedes compararlo con tu lista.');
  };

  const handleAdd = () => {
    const result = getValidCalculation();
    if (!result) return;
    setPreview(result);
    setAppliances((current) => [...current, { ...result, id: Date.now() }]);
    setNotice(`${result.name} se añadió a tu lista.`);
  };

  const handleDelete = (id: number) => {
    const removed = appliances.find((appliance) => appliance.id === id);
    setAppliances((current) => current.filter((appliance) => appliance.id !== id));
    setNotice(removed ? `${removed.name} se quitó de tu lista.` : '');
  };

  const handleClearForm = () => {
    setForm(emptyForm);
    setErrors({});
    setPreview(null);
    setNotice('Formulario limpio. Puedes empezar un nuevo cálculo.');
  };

  const handleResetAll = () => {
    setForm(defaultForm);
    setErrors({});
    setPreview(initialPreview());
    setAppliances(initialAppliances);
    setNotice('Todo volvió a los valores de ejemplo.');
  };

  return (
    <main className="app-shell">
      <div className="page-wrap">
        <header className="topbar">
          <div className="brand" data-testid="text-brand">
            <span className="brand-mark" aria-hidden="true">
              <Zap size={18} fill="currentColor" />
            </span>
            <span>cuenta<span style={{ color: 'hsl(var(--accent))' }}>W</span></span>
          </div>
          <div className="header-note">
            <i aria-hidden="true" />
            herramienta para el hogar
          </div>
        </header>

        <section className="hero" aria-labelledby="main-title">
          <div className="eyebrow">Tu energía, en números claros</div>
          <h1 id="main-title">
            Entiende lo que <em>consume</em> tu casa.
          </h1>
          <p className="hero-copy">
            Calcula cuánto usa cada electrodoméstico al mes y descubre dónde una pequeña decisión puede hacer una gran diferencia.
          </p>
        </section>

        <div className="workspace">
          <section className="panel calculator-panel" aria-labelledby="calculator-title">
            <div className="panel-heading">
              <div>
                <h2 id="calculator-title">Calcula un electrodoméstico</h2>
                <p>Completa los datos de uso mensual.</p>
              </div>
              <div className="panel-badge">
                <Calculator size={12} />
                paso 01
              </div>
            </div>

            {Object.keys(errors).length > 0 ? (
              <div className="error-banner" role="alert" data-testid="status-form-error">
                <AlertCircle size={15} />
                <span>Revisa los campos marcados para obtener un cálculo válido.</span>
              </div>
            ) : null}

            <form className="energy-form" onSubmit={handleCalculate} noValidate>
              <FormField
                id="name"
                label="Nombre del electrodoméstico"
                hint="ej. televisor"
                type="text"
                value={form.name}
                onChange={(value) => updateField('name', value)}
                error={errors.name}
              />
              <div className="field-row">
                <FormField
                  id="power"
                  label="Potencia"
                  hint="dato del equipo"
                  suffix="W"
                  value={form.power}
                  onChange={(value) => updateField('power', value)}
                  error={errors.power}
                />
                <FormField
                  id="hours"
                  label="Uso diario"
                  hint="promedio"
                  suffix="h / día"
                  value={form.hours}
                  onChange={(value) => updateField('hours', value)}
                  error={errors.hours}
                />
              </div>
              <div className="field-row">
                <FormField
                  id="days"
                  label="Días de uso"
                  hint="en el mes"
                  suffix="días"
                  value={form.days}
                  onChange={(value) => updateField('days', value)}
                  error={errors.days}
                />
                <FormField
                  id="price"
                  label="Precio de la energía"
                  hint="de tu factura"
                  suffix="$ / kWh"
                  value={form.price}
                  onChange={(value) => updateField('price', value)}
                  error={errors.price}
                />
              </div>
              <div className="form-actions">
                <button className="button button-primary" type="submit" data-testid="button-calculate">
                  <Calculator size={15} />
                  Calcular consumo
                </button>
                <button className="button button-secondary" type="button" onClick={handleAdd} data-testid="button-add-appliance">
                  <Plus size={16} />
                  Añadir a la lista
                </button>
                <button className="button button-quiet" type="button" onClick={handleClearForm} data-testid="button-clear-form">
                  Limpiar
                </button>
              </div>
              <div className="helper-line">
                <CircleHelp size={14} />
                <span>Consumo = (W ÷ 1000) × horas al día × días del mes.</span>
              </div>
            </form>

            {preview ? (
              <div className="preview-card" aria-live="polite" data-testid="card-calculation-result">
                <div className="preview-kicker">
                  <Zap size={13} fill="currentColor" />
                  Resultado del cálculo
                </div>
                <div className="preview-main">
                  <div className="preview-amount" data-testid="text-preview-consumption">
                    {formatNumber(preview.consumption)}
                    <small>kWh / mes</small>
                  </div>
                  <LevelPill level={preview.level} />
                </div>
                <div className="preview-detail">
                  <span>Costo estimado</span>
                  <strong data-testid="text-preview-cost">{formatMoney(preview.cost)} / mes</strong>
                </div>
              </div>
            ) : null}

            {notice ? (
              <div className="helper-line" role="status" data-testid="status-feedback" style={{ marginTop: 13 }}>
                <CirclePlus size={14} />
                <span>{notice}</span>
              </div>
            ) : null}
          </section>

          <div className="list-column">
            <section className="summary-card" aria-labelledby="summary-title">
              <div className="summary-top">
                <div>
                  <div className="summary-label">Tu panorama mensual</div>
                  <h2 id="summary-title">Así se mueve tu energía</h2>
                </div>
                <Lightbulb size={22} color="hsl(var(--secondary))" />
              </div>
              <p>Una vista rápida de todo lo que has añadido.</p>
              <div className="summary-number">
                <strong data-testid="text-total-consumption">{formatNumber(totals.consumption)}</strong>
                <span>kWh / mes</span>
              </div>
              <div className="summary-stats">
                <div className="summary-stat">
                  <span>Costo estimado</span>
                  <strong data-testid="text-total-cost">{formatMoney(totals.cost)}</strong>
                </div>
                <div className="summary-stat">
                  <span>Equipos</span>
                  <strong data-testid="text-appliance-count">{appliances.length}</strong>
                </div>
              </div>
            </section>

            <section className="panel list-panel" aria-labelledby="list-title">
              <div className="list-heading">
                <div>
                  <h2 id="list-title">Mi lista de consumo</h2>
                  <p>Agrega equipos para ver el total.</p>
                </div>
                <span className="count-badge" data-testid="text-list-count">{appliances.length}</span>
              </div>

              {appliances.length > 0 ? (
                <div className="appliance-list">
                  {appliances.map((appliance) => (
                    <div className="appliance-row" key={appliance.id} data-testid={`row-appliance-${appliance.id}`}>
                      <div className="appliance-info">
                        <div className="appliance-name" title={appliance.name}>{appliance.name}</div>
                        <div className="appliance-meta">
                          {appliance.power} W · {appliance.hours} h/día · {appliance.days} días
                        </div>
                      </div>
                      <div className="appliance-figures">
                        <div className="appliance-kwh">{formatNumber(appliance.consumption)} kWh</div>
                        <div className="appliance-cost">{formatMoney(appliance.cost)}</div>
                      </div>
                      <button
                        className="delete-button"
                        type="button"
                        aria-label={`Eliminar ${appliance.name}`}
                        title={`Eliminar ${appliance.name}`}
                        onClick={() => handleDelete(appliance.id)}
                        data-testid={`button-delete-${appliance.id}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-list" data-testid="empty-appliance-list">
                  <div>
                    <CirclePlus size={21} />
                    <strong>Aún no hay equipos</strong>
                    <p>Calcula un electrodoméstico y añádelo para comenzar tu mapa de consumo.</p>
                  </div>
                </div>
              )}

              <div className="list-footer">
                <span className="list-footer-note">Valores aproximados · moneda local</span>
                <button className="button button-quiet" type="button" onClick={handleResetAll} data-testid="button-reset-all">
                  <RotateCcw size={13} />
                  Reiniciar todo
                </button>
              </div>
            </section>

            <aside className="tip-strip" data-testid="text-saving-tip">
              <Lightbulb size={17} />
              <p><strong>Pequeño cambio, gran pista.</strong> Si un equipo está en nivel ALTO, prueba reducir una hora diaria y vuelve a calcular.</p>
            </aside>
          </div>
        </div>
      </div>
    </main>
  );
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={CalculatorHome} />
        <Route component={() => <CalculatorHome />} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;