import {
  Archive,
  Bluetooth,
  Box,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Download,
  Gauge,
  Grid2X2,
  Home,
  Keyboard,
  Monitor,
  PackagePlus,
  PackageSearch,
  Save,
  Search,
  Settings,
  SlidersHorizontal,
  TriangleAlert
} from './icons.jsx';
import { TheSvgIcon } from './theSvgIcons.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';
import { formatAmount, formatDateTime, formatOperationAmount, nextMonthIso, todayIso } from './format.js';
import { autoScaleProfileId, scaleProfiles } from './scales/profiles/index.js';
import { ScaleAdapter } from './scaleAdapter.js';

const operationTypes = ['Приемка', 'Списание', 'Инвентаризация'];
const categories = ['Все', 'Мука и крупы', 'Мясо и птица', 'Овощи и фрукты', 'Молочные', 'Прочее'];
const sourceOptions = [
  { value: 'Bluetooth', label: 'Bluetooth', brandSlug: 'bluetooth' },
  { value: 'ручной ввод', label: 'Ручной ввод', icon: Keyboard },
  { value: 'эмулятор', label: 'Эмулятор', icon: Monitor }
];

function productVisual(product) {
  const map = {
    'Мука пшеничная': 'МУ',
    'Куриное филе': 'КФ',
    Помидоры: 'ПО',
    'Молоко 2.5%': 'МЛ',
    Яйца: 'ЯЙ',
    'Соус томатный': 'СО',
    'Рис круглый': 'РИ',
    'Сахар-песок': 'СА'
  };
  return map[product.name] || product.name.slice(0, 2).toUpperCase();
}

function StatusDot({ tone = 'success' }) {
  return <span className={`status-dot ${tone}`} aria-hidden="true" />;
}

function TopBar() {
  return (
    <header className="topbar">
      <div className="brand">
        <button className="icon-button" type="button" aria-label="Меню">
          <SlidersHorizontal size={22} />
        </button>
        <img src="/weightstock-icon.svg" alt="" className="brand-mark" />
        <strong>WeightStock</strong>
      </div>
      <button className="ghost top-action" type="button">Рабочая смена</button>
    </header>
  );
}

function ProductTile({ product, selected, onSelect }) {
  return (
    <button
      className={`product-tile ${selected ? 'selected' : ''}`}
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(product)}
    >
      <span className="product-art" aria-hidden="true">{productVisual(product)}</span>
      <span className="product-copy">
        <strong>{product.name}</strong>
        <small>{product.category}</small>
        <span>Остаток</span>
        <b>{formatAmount(product)}</b>
        <em>{product.storageLocation}</em>
      </span>
    </button>
  );
}

function ProductPicker({ products, selectedProduct, query, category, onQuery, onCategory, onSelect }) {
  return (
    <section className="surface product-picker" aria-labelledby="products-title">
      <div className="filters">
        <label className="search-field">
          <Search size={22} />
          <input
            aria-label="Поиск продукта"
            value={query}
            placeholder="Поиск продукта"
            onChange={(event) => onQuery(event.target.value)}
          />
        </label>
        <label className="select-field">
          <PackageSearch size={20} />
          <select aria-label="Категория" value={category} onChange={(event) => onCategory(event.target.value)}>
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>
          <ChevronDown size={18} aria-hidden="true" />
        </label>
        <button className="view-button active" type="button" aria-label="Плитки">
          <Grid2X2 size={20} />
        </button>
      </div>

      <nav className="category-tabs" aria-label="Категории товаров">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            className={item === category ? 'active' : ''}
            onClick={() => onCategory(item)}
          >
            {item}
          </button>
        ))}
      </nav>

      <div className="product-grid" id="products-title">
        {products.map((product) => (
          <ProductTile
            key={product.id}
            product={product}
            selected={selectedProduct?.id === product.id}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}

function OperationPanel({
  product,
  suppliers,
  reading,
  status,
  operationType,
  onOperationType,
  onSource,
  form,
  onFormChange,
  onSave,
  saving
}) {
  const amountLabel = product?.accountingType === 'piece' ? `${reading.units || 1}` : (reading.grams / 1000).toFixed(3);
  const unitLabel = product?.accountingType === 'piece' ? product.unit : product?.unit || 'кг';

  return (
    <aside className="surface operation-panel" aria-label="Операция учета">
      <div className="current-value">
        <span>Текущее значение</span>
        <strong>{amountLabel}<small>{unitLabel}</small></strong>
        <div className="reading-meta">
          <span>Тара: {(form.tareGrams / 1000).toFixed(3)} кг</span>
          <button type="button" className="ghost" onClick={() => onFormChange('tareGrams', 0)}>Сброс</button>
        </div>
        <p className={`source-status ${status.tone}`}>
          <StatusDot tone={status.tone === 'success' ? 'success' : 'warning'} />
          {status.text}
        </p>
      </div>

      <div className="control-group" aria-label="Источник данных">
        {sourceOptions.map((option) => {
          const Icon = option.icon;
          return (
            <button
              type="button"
              key={option.value}
              className={reading.source === option.value ? 'active' : ''}
              onClick={() => onSource(option.value)}
            >
              {option.brandSlug ? <TheSvgIcon slug={option.brandSlug} label="" size={21} /> : <Icon size={21} />}
              {option.label}
            </button>
          );
        })}
      </div>

      <div className="operation-switch" aria-label="Операция">
        {operationTypes.map((type) => (
          <button
            key={type}
            type="button"
            className={operationType === type ? 'active' : ''}
            onClick={() => onOperationType(type)}
          >
            {type === 'Приемка' ? <Download size={20} /> : type === 'Списание' ? <PackagePlus size={20} /> : <ClipboardList size={20} />}
            {type}
          </button>
        ))}
      </div>

      <div className="form-grid">
        <label>
          <span>Партия</span>
          <input value={form.batchCode} onChange={(event) => onFormChange('batchCode', event.target.value)} />
        </label>
        <label>
          <span>Поставщик</span>
          <select value={form.supplierId} onChange={(event) => onFormChange('supplierId', Number(event.target.value))}>
            {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
          </select>
        </label>
        <label>
          <span>Срок годности</span>
          <input type="date" value={form.expiresAt} onChange={(event) => onFormChange('expiresAt', event.target.value)} />
        </label>
        <label>
          <span>Тара, г</span>
          <input
            type="number"
            min="0"
            value={form.tareGrams}
            onChange={(event) => onFormChange('tareGrams', Number(event.target.value || 0))}
          />
        </label>
      </div>

      {reading.source === 'ручной ввод' ? (
        <label className="manual-field">
          <span>{product?.accountingType === 'piece' ? 'Количество, шт.' : 'Вес, г'}</span>
          <input
            type="number"
            min="1"
            value={product?.accountingType === 'piece' ? reading.units : reading.grams}
            onChange={(event) => onFormChange(product?.accountingType === 'piece' ? 'manualUnits' : 'manualGrams', Number(event.target.value || 0))}
          />
        </label>
      ) : null}

      <label className="note-field">
        <span>Примечание</span>
        <input
          maxLength="150"
          value={form.note}
          placeholder="Примечание необязательно"
          onChange={(event) => onFormChange('note', event.target.value)}
        />
      </label>

      <button className="save-button" type="button" onClick={onSave} disabled={!product || saving}>
        <Save size={22} />
        {saving ? 'Сохранение...' : 'Сохранить операцию'}
      </button>
    </aside>
  );
}

function LastOperation({ operation }) {
  return (
    <section className="surface last-operation" aria-label="Последняя операция">
      <div className="section-title">
        <span>Последняя операция</span>
        {operation ? <b><CheckCircle2 size={18} /> Успешно</b> : null}
      </div>
      {operation ? (
        <div className="last-row">
          <span className="op-icon"><Download size={24} /></span>
          <strong>{operation.type}</strong>
          <span>{operation.productName}</span>
          <b>{formatOperationAmount(operation)}</b>
          <small>Партия<br />{operation.batchCode || 'без партии'}</small>
          <small>Время<br />{formatDateTime(operation.createdAt)}</small>
          <small>Источник<br />{operation.source}</small>
        </div>
      ) : (
        <p className="empty">Сохраните первую операцию, чтобы увидеть подтверждение.</p>
      )}
    </section>
  );
}

function StockSummary({ stocks }) {
  const low = stocks?.lowStock || [];
  return (
    <section className="surface stock-summary" aria-label="Остаток">
      <div className="section-title">
        <span>Остаток</span>
        <b className={low.length ? 'danger' : 'ok'}><TriangleAlert size={18} /> Низкий остаток: {low.length}</b>
      </div>
      <div className="low-list">
        {low.slice(0, 3).map((product) => (
          <span key={product.id}>
            <strong>{product.name}</strong>
            <b>{formatAmount(product)}</b>
            <small>{product.storageLocation}</small>
          </span>
        ))}
        {!low.length ? <p className="empty">Критических остатков нет.</p> : null}
      </div>
    </section>
  );
}

function JournalView({ operations }) {
  return (
    <section className="surface full-view">
      <div className="section-title">
        <span>Операции</span>
        <a className="ghost-link" href="/api/export/operations.csv">Экспорт CSV</a>
      </div>
      <div className="data-table" role="table" aria-label="Журнал операций">
        <div role="row" className="table-head">
          <span>Время</span><span>Операция</span><span>Товар</span><span>Количество</span><span>Источник</span><span>Партия</span>
        </div>
        {operations.map((operation) => (
          <div role="row" key={operation.id}>
            <span>{formatDateTime(operation.createdAt)}</span>
            <span>{operation.type}</span>
            <span>{operation.productName}</span>
            <span>{formatOperationAmount(operation)}</span>
            <span>{operation.source}</span>
            <span>{operation.batchCode || '-'}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function StocksView({ stocks }) {
  return (
    <section className="surface full-view">
      <div className="section-title">
        <span>Остатки</span>
        <b>{stocks?.totals?.products || 0} товаров</b>
      </div>
      <div className="data-table stock-table" role="table" aria-label="Остатки">
        <div role="row" className="table-head">
          <span>Товар</span><span>Категория</span><span>Остаток</span><span>Место хранения</span><span>Статус</span>
        </div>
        {(stocks?.products || []).map((product) => (
          <div role="row" key={product.id}>
            <span>{product.name}</span>
            <span>{product.category}</span>
            <span>{formatAmount(product)}</span>
            <span>{product.storageLocation}</span>
            <span className={product.lowStock ? 'status-danger' : 'status-ok'}>{product.lowStock ? 'низкий' : 'норма'}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProductsView({ adminPin, onAdminPin, onCreateProduct }) {
  const [draft, setDraft] = useState({
    name: '',
    category: 'Прочее',
    unit: 'кг',
    accountingType: 'weight',
    initialStock: 0,
    minStock: 0,
    storageLocation: ''
  });

  function update(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  return (
    <section className="surface full-view settings-view">
      <div className="section-title">
        <span>Товары</span>
        <b>PIN администратора нужен для записи</b>
      </div>
      <label>
        <span>Admin PIN</span>
        <input value={adminPin} onChange={(event) => onAdminPin(event.target.value)} placeholder="1234" />
      </label>
      <div className="form-grid">
        <label><span>Название</span><input value={draft.name} onChange={(event) => update('name', event.target.value)} /></label>
        <label><span>Категория</span><input value={draft.category} onChange={(event) => update('category', event.target.value)} /></label>
        <label><span>Ед.</span><input value={draft.unit} onChange={(event) => update('unit', event.target.value)} /></label>
        <label>
          <span>Тип учета</span>
          <select value={draft.accountingType} onChange={(event) => update('accountingType', event.target.value)}>
            <option value="weight">Весовой</option>
            <option value="piece">Штучный</option>
          </select>
        </label>
        <label><span>Начальный остаток</span><input type="number" min="0" value={draft.initialStock} onChange={(event) => update('initialStock', Number(event.target.value || 0))} /></label>
        <label><span>Минимум</span><input type="number" min="0" value={draft.minStock} onChange={(event) => update('minStock', Number(event.target.value || 0))} /></label>
        <label><span>Место хранения</span><input value={draft.storageLocation} onChange={(event) => update('storageLocation', event.target.value)} /></label>
      </div>
      <button className="save-button compact" type="button" onClick={() => onCreateProduct(draft)}>
        Добавить товар
      </button>
    </section>
  );
}

function SettingsView({ adminPin, onAdminPin, settings, onSave, health, scaleDiagnostics }) {
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);
  const [selectedScaleProfile, setSelectedScaleProfile] = useState(autoScaleProfileId);
  const [profileQuery, setProfileQuery] = useState('');

  useEffect(() => {
    setAllowNegativeStock(settings?.allowNegativeStock === 'true');
    setSelectedScaleProfile(settings?.selectedScaleProfile || autoScaleProfileId);
  }, [settings]);

  const profileStatus = {
    supported: 'поддерживается',
    limited: 'ограниченно',
    experimental: 'экспериментально'
  };
  const selectedProfile = scaleProfiles.find((profile) => profile.id === selectedScaleProfile);
  const visibleProfiles = useMemo(() => {
    const query = profileQuery.trim().toLowerCase();
    if (!query) return scaleProfiles;
    return scaleProfiles.filter((profile) => [
      profile.name,
      profile.id,
      ...(profile.models || [])
    ].some((value) => String(value).toLowerCase().includes(query)));
  }, [profileQuery]);

  return (
    <section className="surface full-view settings-view">
      <div className="section-title">
        <span>Настройки</span>
        <b>Локальный стенд</b>
      </div>
      <label>
        <span>Admin PIN</span>
        <input value={adminPin} onChange={(event) => onAdminPin(event.target.value)} placeholder="1234" />
      </label>
      <label className="checkbox-row">
        <input type="checkbox" checked={allowNegativeStock} onChange={(event) => setAllowNegativeStock(event.target.checked)} />
        Разрешить отрицательные остатки
      </label>
      <div className="settings-block scale-settings">
        <div className="settings-block-title">
          <span>Профиль весов</span>
          <b>{selectedProfile ? profileStatus[selectedProfile.status] || selectedProfile.status : 'автоопределение'}</b>
        </div>
        <div className="form-grid">
          <label>
            <span>Режим подключения</span>
            <select value={selectedScaleProfile} onChange={(event) => setSelectedScaleProfile(event.target.value)}>
              <option value={autoScaleProfileId}>Автоопределение</option>
              {scaleProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
            </select>
          </label>
          <label>
            <span>Поиск профиля</span>
            <input
              value={profileQuery}
              placeholder="Бренд или модель"
              onChange={(event) => setProfileQuery(event.target.value)}
            />
          </label>
        </div>
        <div className="profile-list" aria-label="Публичные профили весов">
          <article className={selectedScaleProfile === autoScaleProfileId ? 'active' : ''}>
            <button type="button" onClick={() => setSelectedScaleProfile(autoScaleProfileId)}>
              Автоопределение
            </button>
            <p>Поиск по стандартному WSS, BLE UART, HID и публичным семействам BLE-весов.</p>
            <em>профиль по умолчанию</em>
          </article>
          {visibleProfiles.map((profile) => (
            <article key={profile.id} className={selectedScaleProfile === profile.id ? 'active' : ''}>
              <button type="button" onClick={() => setSelectedScaleProfile(profile.id)}>
                {profile.name}
              </button>
              <p>{profile.models?.slice(0, 4).join(', ')}</p>
              <a href={profile.sourceUrl} target="_blank" rel="noreferrer">
                {profileStatus[profile.status] || profile.status}
              </a>
            </article>
          ))}
        </div>
      </div>
      <div className="settings-block diagnostics-block">
        <div className="settings-block-title">
          <span>Диагностика</span>
          <b>только для обслуживания</b>
        </div>
        <dl>
          <div>
            <dt><TheSvgIcon slug="nodejs" label="API" size={20} /> API</dt>
            <dd>{health?.server || 'нет данных'}</dd>
          </div>
          <div>
            <dt><TheSvgIcon slug="sqlite" label="SQLite" size={20} /> SQLite</dt>
            <dd>{health?.sqlite || 'нет данных'}</dd>
          </div>
          <div>
            <dt><TheSvgIcon slug="bluetooth" label="Bluetooth" size={20} /> Web Bluetooth</dt>
            <dd>{scaleDiagnostics?.webBluetooth ? 'доступен' : 'недоступен'}</dd>
          </div>
          <div>
            <dt>Secure context</dt>
            <dd>{scaleDiagnostics?.secureContext === null ? 'нет данных' : scaleDiagnostics?.secureContext ? 'да' : 'нет'}</dd>
          </div>
          <div>
            <dt>Выбранный профиль</dt>
            <dd>{scaleDiagnostics?.selectedProfileId || selectedScaleProfile}</dd>
          </div>
          <div>
            <dt>Подключенный профиль</dt>
            <dd>{scaleDiagnostics?.connectedProfileId || 'не подключено'}</dd>
          </div>
          <div>
            <dt>Устройство</dt>
            <dd>{scaleDiagnostics?.connectedDeviceName || 'не подключено'}</dd>
          </div>
          <div>
            <dt>BLE service</dt>
            <dd>{scaleDiagnostics?.lastServiceUuid || 'нет данных'}</dd>
          </div>
          <div>
            <dt>BLE characteristic</dt>
            <dd>{scaleDiagnostics?.lastCharacteristicUuid || 'нет данных'}</dd>
          </div>
          <div>
            <dt>Последний raw frame</dt>
            <dd>{scaleDiagnostics?.lastRawFrame || 'нет данных'}</dd>
          </div>
          <div>
            <dt>Последняя ошибка</dt>
            <dd>{scaleDiagnostics?.lastError || 'нет'}</dd>
          </div>
        </dl>
      </div>
      <button
        className="save-button compact"
        type="button"
        onClick={() => onSave({ allowNegativeStock, selectedScaleProfile })}
      >
        Сохранить настройки
      </button>
    </section>
  );
}

function BottomNav({ activeTab, onTab }) {
  const tabs = [
    { key: 'operations', label: 'Операции', icon: Home },
    { key: 'journal', label: 'Журнал', icon: ClipboardList },
    { key: 'products', label: 'Товары', icon: Box },
    { key: 'stocks', label: 'Остатки', icon: Gauge },
    { key: 'settings', label: 'Настройки', icon: Settings }
  ];

  return (
    <nav className="bottom-nav" aria-label="Основная навигация">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <button
            key={tab.key}
            type="button"
            className={activeTab === tab.key ? 'active' : ''}
            onClick={() => onTab(tab.key)}
          >
            <Icon size={22} />
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}

export default function App() {
  const [health, setHealth] = useState(null);
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [operations, setOperations] = useState([]);
  const [stocks, setStocks] = useState(null);
  const [settings, setSettings] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Все');
  const [operationType, setOperationType] = useState('Приемка');
  const [activeTab, setActiveTab] = useState('operations');
  const [reading, setReading] = useState({
    grams: 850,
    units: 1,
    source: 'эмулятор',
    stable: true,
    deviceName: 'Эмулятор',
    profileId: 'emulator'
  });
  const [scaleDiagnostics, setScaleDiagnostics] = useState({
    selectedProfileId: autoScaleProfileId,
    connectedProfileId: null,
    connectedDeviceName: null,
    webBluetooth: false,
    secureContext: null,
    lastServiceUuid: null,
    lastCharacteristicUuid: null,
    lastRawFrame: null,
    lastError: null
  });
  const [status, setStatus] = useState({ text: 'Эмулятор готов к работе.', tone: 'success', mode: 'эмулятор' });
  const [saving, setSaving] = useState(false);
  const [adminPin, setAdminPin] = useState('1234');
  const [toast, setToast] = useState('');
  const [form, setForm] = useState({
    batchCode: `П-${todayIso()}-01`,
    supplierId: 1,
    expiresAt: nextMonthIso(),
    tareGrams: 0,
    note: ''
  });
  const adapterRef = useRef(null);

  const refresh = useCallback(async () => {
    const [healthData, productData, supplierData, operationData, stockData, settingsData] = await Promise.all([
      api.health(),
      api.products({ query, category }),
      api.suppliers(),
      api.operations({ limit: 25 }),
      api.stocks(),
      api.settings()
    ]);
    setHealth(healthData);
    setProducts(productData);
    setSuppliers(supplierData);
    setOperations(operationData);
    setStocks(stockData);
    setSettings(settingsData);
    setSelectedProduct((current) => current ? productData.find((product) => product.id === current.id) || productData[0] : productData[0]);
  }, [category, query]);

  useEffect(() => {
    refresh().catch((error) => setToast(error.message));
  }, [refresh]);

  useEffect(() => {
    adapterRef.current = new ScaleAdapter({
      onReading: setReading,
      onStatus: setStatus,
      onDiagnostics: setScaleDiagnostics,
      selectedProfileId: settings?.selectedScaleProfile || autoScaleProfileId
    });
  }, []);

  useEffect(() => {
    const profileId = settings?.selectedScaleProfile || autoScaleProfileId;
    adapterRef.current?.setProfileId(profileId);
  }, [settings?.selectedScaleProfile]);

  const filteredProducts = useMemo(() => products, [products]);

  function updateForm(key, value) {
    if (key === 'manualGrams') {
      setReading((current) => ({ ...current, grams: value, source: 'ручной ввод', stable: true }));
      return;
    }
    if (key === 'manualUnits') {
      setReading((current) => ({ ...current, units: value, source: 'ручной ввод', stable: true }));
      return;
    }
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSource(source) {
    if (source === 'Bluetooth') {
      await adapterRef.current.connectBluetooth();
      return;
    }
    if (source === 'ручной ввод') {
      adapterRef.current.manual();
      return;
    }
    adapterRef.current.emulate();
  }

  async function handleSave() {
    if (!selectedProduct) return;
    setSaving(true);
    setToast('');
    try {
      const isPiece = selectedProduct.accountingType === 'piece';
      await api.createOperation({
        type: operationType,
        productId: selectedProduct.id,
        batchCode: form.batchCode,
        supplierId: form.supplierId,
        expiresAt: form.expiresAt,
        quantityGrams: isPiece ? null : reading.grams,
        quantityUnits: isPiece ? reading.units : null,
        tareGrams: isPiece ? 0 : form.tareGrams,
        source: reading.source,
        stable: reading.stable,
        deviceName: reading.deviceName,
        scaleProfileId: reading.profileId,
        note: form.note
      });
      setToast('Операция сохранена.');
      await refresh();
    } catch (error) {
      setToast(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateProduct(payload) {
    setToast('');
    try {
      await api.createProduct(payload, adminPin);
      setToast('Товар добавлен.');
      await refresh();
    } catch (error) {
      setToast(error.message);
    }
  }

  async function handleSaveSettings(payload) {
    setToast('');
    try {
      await api.updateSettings(payload, adminPin);
      setToast('Настройки сохранены.');
      await refresh();
    } catch (error) {
      setToast(error.message);
    }
  }

  return (
    <div className="app-shell">
      <TopBar />
      {toast ? <div className="toast" role="status">{toast}</div> : null}

      {activeTab === 'operations' ? (
        <main className="workspace">
          <ProductPicker
            products={filteredProducts}
            selectedProduct={selectedProduct}
            query={query}
            category={category}
            onQuery={setQuery}
            onCategory={setCategory}
            onSelect={setSelectedProduct}
          />
          <OperationPanel
            product={selectedProduct}
            suppliers={suppliers}
            reading={reading}
            status={status}
            operationType={operationType}
            onOperationType={setOperationType}
            onSource={handleSource}
            form={form}
            onFormChange={updateForm}
            onSave={handleSave}
            saving={saving}
          />
          <LastOperation operation={operations[0]} />
          <StockSummary stocks={stocks} />
        </main>
      ) : null}

      {activeTab === 'journal' ? <JournalView operations={operations} /> : null}
      {activeTab === 'products' ? <ProductsView adminPin={adminPin} onAdminPin={setAdminPin} onCreateProduct={handleCreateProduct} /> : null}
      {activeTab === 'stocks' ? <StocksView stocks={stocks} /> : null}
      {activeTab === 'settings' ? (
        <SettingsView
          adminPin={adminPin}
          onAdminPin={setAdminPin}
          settings={settings}
          onSave={handleSaveSettings}
          health={health}
          scaleDiagnostics={scaleDiagnostics}
        />
      ) : null}

      <BottomNav activeTab={activeTab} onTab={setActiveTab} />
    </div>
  );
}
