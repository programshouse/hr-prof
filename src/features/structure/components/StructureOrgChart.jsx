import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MoveHorizontal, ChevronsDownUp, ChevronsUpDown, Hand, Scan, ZoomIn, ZoomOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import { sortStructureNodes } from '../utils/structureUtils';
import StructureTeamColumn from './StructureTeamColumn';

const EMPTY_ARRAY = [];
const MIN_ZOOM = 10;
const MAX_ZOOM = 150;
const clampZoom = (value) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(value)));

function containsResearch(node, visited = new Set()) {
  if (!node || visited.has(node)) return false;
  visited.add(node);
  if (node.research_sections?.length) return true;
  return (node.children ?? node.employees ?? []).some((child) => containsResearch(child, visited));
}

function ToolButton({ icon: Icon, label, onClick, disabled, children }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-600 transition hover:bg-violet-50 hover:text-violet-700 focus-visible:ring-2 focus-visible:ring-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
    >
      <Icon className="size-4" />
      {children}
    </button>
  );
}

export default function StructureOrgChart({
  hierarchy,
  managers,
  isDepartmentView = false,
  legend = EMPTY_ARRAY,
  legendTranslationPrefix = 'structure.roles',
}) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.dir() === 'rtl';
  const controlLabel = (key, english, arabic) => t(`structure.${key}`, {
    defaultValue: isArabic ? arabic : english,
  });
  const [zoom, setZoom] = useState(100);
  const [dragging, setDragging] = useState(false);
  const [expansion, setExpansion] = useState(null);
  const viewportRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const zoomRef = useRef(100);
  const scrollTarget = useRef(null);
  const fitMode = useRef('width');
  const source = hierarchy ?? managers ?? EMPTY_ARRAY;
  const roots = useMemo(() => sortStructureNodes(source), [source]);
  const hasResearch = useMemo(() => roots.some((node) => containsResearch(node)), [roots]);
  const canvasWidth = hasResearch ? 1500 : isDepartmentView ? 1080 : 1440;

  // Fit initially, and keep the selected fit mode on viewport resize.
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const resize = () => {
      if (!fitMode.current) return;
      const canvas = canvasRef.current;
      if (!canvas || !viewport.clientWidth || !viewport.clientHeight) return;
      const byWidth = (viewport.clientWidth - 20) / canvasWidth;
      const byHeight = (viewport.clientHeight - 16) / canvas.offsetHeight;
      const nextZoom = clampZoom(100 * Math.min(1, byWidth, fitMode.current === 'all' ? byHeight : 1));
      zoomRef.current = nextZoom;
      setZoom(nextZoom);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [canvasWidth]);

  // Apply the pending position only after the zoomed layout has been committed.
  useLayoutEffect(() => {
    const target = scrollTarget.current;
    const viewport = viewportRef.current;
    if (!target || !viewport) return;
    if (target.top) {
      viewport.scrollTop = 0;
      viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    } else {
      viewport.scrollTop = Math.max(0, target.y * zoom / target.zoom - viewport.clientHeight / 2);
      viewport.scrollLeft = Math.max(0, target.x * zoom / target.zoom - viewport.clientWidth / 2);
    }
    scrollTarget.current = null;
  }, [zoom]);

  const changeZoom = (value) => {
    const nextZoom = clampZoom(value);
    if (nextZoom === zoomRef.current) return;
    const viewport = viewportRef.current;
    fitMode.current = null;
    if (viewport) {
      scrollTarget.current = {
        x: viewport.scrollLeft + viewport.clientWidth / 2,
        y: viewport.scrollTop + viewport.clientHeight / 2,
        zoom: zoomRef.current,
      };
    }
    zoomRef.current = nextZoom;
    setZoom(nextZoom);
  };

  const fitView = (all = false) => {
    const viewport = viewportRef.current;
    const canvas = canvasRef.current;
    if (!viewport || !canvas) return;
    fitMode.current = all ? 'all' : 'width';
    const nextZoom = clampZoom(100 * Math.min(
      1,
      (viewport.clientWidth - 20) / canvasWidth,
      all ? (viewport.clientHeight - 16) / canvas.offsetHeight : 1
    ));
    const centerTop = () => {
      viewport.scrollTop = 0;
      viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    };
    if (nextZoom === zoomRef.current) {
      centerTop();
    } else {
      scrollTarget.current = { top: true };
      zoomRef.current = nextZoom;
      setZoom(nextZoom);
    }
  };

  const startDrag = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (event.target.closest('button, a, input, select, [role="menuitem"], [data-org-scroll]')) return;
    // Do not capture pointer gestures starting on the native scrollbars.
    const viewport = event.currentTarget;
    const bounds = viewport.getBoundingClientRect();
    if (event.clientX >= bounds.left + viewport.clientWidth || event.clientY >= bounds.top + viewport.clientHeight) return;
    dragRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: viewport.scrollLeft,
      top: viewport.scrollTop,
    };
    viewport.setPointerCapture(event.pointerId);
    setDragging(true);
    event.preventDefault();
  };

  const moveDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    event.currentTarget.scrollLeft = drag.left - event.clientX + drag.x;
    event.currentTarget.scrollTop = drag.top - event.clientY + drag.y;
  };

  const endDrag = (event) => {
    if (dragRef.current?.id !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const setAllExpanded = (expanded) => {
    setExpansion({ expanded });
    fitMode.current = null;
    const viewport = viewportRef.current;
    if (viewport) viewport.scrollTop = 0;
  };

  if (!roots.length) return null;

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-slate-200 px-3 py-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {legend.map((item) => (
            <span key={item.role} className="flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-slate-600">
              <span className={cn('size-2 rounded-full', item.color)} />
              {t(`${legendTranslationPrefix}.${item.role}`, { defaultValue: item.label })}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <div className="hidden items-center gap-1.5 pe-2 text-[11px] text-slate-400 2xl:flex">
            <Hand className="size-3.5" />
            {controlLabel('dragHint', 'Drag to move', 'اسحب للتحرك')}
          </div>

          <ToolButton icon={ChevronsDownUp} label={controlLabel('collapseAll', 'Collapse branches', 'طي الفروع')} onClick={() => setAllExpanded(false)} />
          <ToolButton icon={ChevronsUpDown} label={controlLabel('expandAll', 'Expand branches', 'توسيع الفروع')} onClick={() => setAllExpanded(true)} />
          <span className="mx-1 h-5 w-px bg-slate-200" />
          <ToolButton icon={ZoomOut} label={t('structure.zoomOut')} disabled={zoom <= MIN_ZOOM} onClick={() => changeZoom(zoom - 10)} />
          <span aria-live="polite" className="min-w-10 text-center text-xs font-semibold tabular-nums text-slate-700">{zoom}%</span>
          <ToolButton icon={ZoomIn} label={t('structure.zoomIn')} disabled={zoom >= MAX_ZOOM} onClick={() => changeZoom(zoom + 10)} />
          <span className="mx-1 h-5 w-px bg-slate-200" />
          <ToolButton icon={Scan} label={controlLabel('fitView', 'Fit view', 'عرض كامل الهيكل')} onClick={() => fitView(true)}>
            <span className="hidden sm:inline">{controlLabel('fitView', 'Fit view', 'عرض كامل الهيكل')}</span>
          </ToolButton>
          <ToolButton icon={MoveHorizontal} label={controlLabel('fitWidth', 'Fit to width', 'ملاءمة العرض')} onClick={() => fitView(false)} />
        </div>
      </div>

      <div
        ref={viewportRef}
        dir="ltr"
        role="region"
        aria-label={t('structure.hierarchy')}
        tabIndex={0}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        className={cn(
          'min-h-0 flex-1 overflow-auto overscroll-contain bg-slate-50/80 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-400',
          dragging ? 'cursor-grabbing select-none [&_*]:cursor-grabbing' : 'cursor-grab'
        )}
        style={{ backgroundImage: 'radial-gradient(#dce3ed 0.7px, transparent 0.7px)', backgroundSize: '18px 18px' }}
      >
        <div className="flex min-w-full w-max justify-center">
          <div
            ref={canvasRef}
            dir={i18n.dir()}
            className="flex shrink-0 flex-col items-center gap-8 px-5 pb-10 pt-5"
            style={{ width: canvasWidth, zoom: zoom / 100 }}
          >
            {roots.map((node, index) => (
              <StructureTeamColumn
                key={`root-${node.id}-${index}`}
                node={node}
                depth={0}
                path={`root-${node.id}-${index}`}
                expansion={expansion}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
