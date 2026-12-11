import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CatalogItem, Site, VodClass } from '../core/types'
import {
  CATEGORIES,
  SORTS,
  categoryDef,
  classesForCategory,
  fetchCategoryItems,
  sortCategoryItems,
  type CategoryId,
  type SortKey,
} from '../core/categories'
import { fetchClasses } from '../core/tvbox'
import { getProxy } from '../core/net'
import { Card } from '../components/Card'
import { RefreshIcon } from '../components/Icons'

interface CategoryViewProps {
  site: Site | null
  demo: boolean
  onOpen: (item: CatalogItem) => void
  onOpenSources: () => void
}

const GENERIC_GENRES = new Set(['电影', '电视剧', '连续剧', '动漫', '综艺', '纪录', '纪录片'])

function genreLabel(name: string): string {
  return name.replace(/(片|剧|动漫|综艺)$/g, '').trim()
}

function FilterRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: string[]
  onChange: (next: string) => void
}) {
  if (!options.length) return null
  return (
    <div className="filter-row">
      <span className="filter-label">{label}</span>
      <div className="filter-options">
        <button
          type="button"
          className={`filter-chip ${!value ? 'is-active' : ''}`}
          data-nav
          onClick={() => onChange('')}
        >
          全部
        </button>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            className={`filter-chip ${value === option ? 'is-active' : ''}`}
            data-nav
            onClick={() => onChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  )
}

export function CategoryView({ site, demo, onOpen, onOpenSources }: CategoryViewProps) {
  const [active, setActive] = useState<CategoryId>('movie')
  const [sort, setSort] = useState<SortKey>('default')
  const [items, setItems] = useState<CatalogItem[]>([])
  const [classes, setClasses] = useState<VodClass[]>([])
  const [filters, setFilters] = useState({ genre: '', year: '', area: '' })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [more, setMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const classesRef = useRef<VodClass[]>([])
  const ticketRef = useRef(0)
  const siteKey = site?.key ?? 'demo'
  const def = categoryDef(active)

  useEffect(() => {
    classesRef.current = []
    setClasses([])
    setFilters({ genre: '', year: '', area: '' })
  }, [siteKey])

  useEffect(() => {
    setFilters({ genre: '', year: '', area: '' })
  }, [active])

  const load = useCallback(
    async (nextPage: number, replace: boolean, category: CategoryId) => {
      const ticket = ++ticketRef.current
      if (replace) {
        setLoading(true)
        setError(null)
      } else {
        setMore(true)
      }

      try {
        const proxy = getProxy()
        if (!demo && site && !classesRef.current.length) {
          classesRef.current = await fetchClasses(site.api, proxy)
          setClasses(classesRef.current)
        }
        const list = await fetchCategoryItems(
          site,
          categoryDef(category),
          classesRef.current,
          nextPage,
          demo,
          proxy,
        )
        if (ticket !== ticketRef.current) return

        setItems((previous) => {
          if (replace) return list
          const seen = new Set(previous.map((item) => item.id))
          return [...previous, ...list.filter((item) => !seen.has(item.id))]
        })
        setPage(nextPage)
        setHasMore(list.length >= 10)
      } catch (err) {
        if (ticket === ticketRef.current) {
          setError((err as Error)?.message || '分类加载失败')
        }
      } finally {
        if (ticket === ticketRef.current) {
          setLoading(false)
          setMore(false)
        }
      }
    },
    [demo, site],
  )

  useEffect(() => {
    setItems([])
    setPage(1)
    setHasMore(true)
    void load(1, true, active)
    return () => {
      ticketRef.current += 1
    }
  }, [active, siteKey, load])

  const emptyText =
    active === 'ai'
      ? '当前站点没有「动漫短剧」分类，去片库换一个站点试试。'
      : active === 'short'
        ? '当前站点没有「短剧」分类，去片库换一个站点试试。'
        : '当前站点这个分类没有返回内容，换一个分类或站点试试。'

  const matchedClasses = useMemo(
    () => classesForCategory(classes, def),
    [classes, def],
  )

  const genreOptions = useMemo(() => {
    const names = new Set<string>()
    for (const cls of matchedClasses) {
      const label = genreLabel(String(cls.type_name ?? ''))
      if (label && !GENERIC_GENRES.has(label)) names.add(label)
    }
    for (const item of items) {
      const label = genreLabel(item.typeName ?? '')
      if (label && !GENERIC_GENRES.has(label)) names.add(label)
    }
    return [...names].slice(0, 18)
  }, [items, matchedClasses])

  const yearOptions = useMemo(
    () =>
      [...new Set(items.map((item) => item.year).filter((year): year is string => Boolean(year)))]
        .sort()
        .reverse()
        .slice(0, 15),
    [items],
  )

  const areaOptions = useMemo(
    () =>
      [...new Set(items.map((item) => item.area).filter((area): area is string => Boolean(area)))]
        .sort((a, b) => a.localeCompare(b, 'zh'))
        .slice(0, 20),
    [items],
  )

  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        if (filters.genre && genreLabel(item.typeName ?? '') !== filters.genre) return false
        if (filters.year && String(item.year ?? '') !== filters.year) return false
        if (filters.area && String(item.area ?? '') !== filters.area) return false
        return true
      }),
    [filters, items],
  )

  const hasFilter = Boolean(filters.genre || filters.year || filters.area)
  const visibleItems = useMemo(
    () => sortCategoryItems(filteredItems, sort),
    [filteredItems, sort],
  )

  return (
    <section className="category-page">
      <header className="category-head">
        <div>
          <span className="eyebrow">浏览</span>
          <h1>分类</h1>
          <p>{demo ? '演示片库' : site?.name ?? '未连接站点'}</p>
        </div>
        <button type="button" className="btn ghost" data-nav onClick={onOpenSources}>
          <RefreshIcon width={15} height={15} />
          换源
        </button>
      </header>

      <div className="category-tabs" role="tablist" aria-label="分类">
        {CATEGORIES.map((category) => (
          <button
            key={category.id}
            type="button"
            role="tab"
            aria-selected={category.id === active}
            className={`category-tab ${category.id === active ? 'is-active' : ''}`}
            data-nav
            onClick={() => setActive(category.id)}
          >
            {category.label}
          </button>
        ))}
      </div>

      <div className="filter-panel">
        <FilterRow
          label="类型"
          value={filters.genre}
          options={genreOptions}
          onChange={(genre) => setFilters((current) => ({ ...current, genre }))}
        />
        <FilterRow
          label="年份"
          value={filters.year}
          options={yearOptions}
          onChange={(year) => setFilters((current) => ({ ...current, year }))}
        />
        <FilterRow
          label="国家/地区"
          value={filters.area}
          options={areaOptions}
          onChange={(area) => setFilters((current) => ({ ...current, area }))}
        />
        {hasFilter ? (
          <button
            type="button"
            className="filter-clear"
            data-nav
            onClick={() => setFilters({ genre: '', year: '', area: '' })}
          >
            清除筛选
          </button>
        ) : null}
      </div>

      <div className="sort-row" role="group" aria-label="排序方式">
        <span className="sort-label">排序</span>
        {SORTS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`sort-chip ${option.id === sort ? 'is-active' : ''}`}
            data-nav
            onClick={() => setSort(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="category-body">
        {loading ? (
          <div className="category-grid">
            {Array.from({ length: 12 }).map((_, index) => (
              <div key={index} className="skel skel-card category-skel" />
            ))}
          </div>
        ) : error ? (
          <div className="empty">
            <h3>分类加载失败</h3>
            <p>{error}</p>
            <button
              type="button"
              className="btn primary"
              data-nav
              onClick={() => void load(1, true, active)}
            >
              重试
            </button>
          </div>
        ) : items.length ? (
          <>
            {visibleItems.length ? (
              <div className="category-grid">
                {visibleItems.map((item, index) => (
                  <Card key={`${item.id}-${index}`} item={item} index={index} onOpen={onOpen} />
                ))}
              </div>
            ) : (
              <div className="empty">
                <h3>没有符合筛选的内容</h3>
                <p>换一个类型、年份或国家试试，或继续加载更多再筛选。</p>
                <button
                  type="button"
                  className="btn ghost"
                  data-nav
                  onClick={() => setFilters({ genre: '', year: '', area: '' })}
                >
                  清除筛选
                </button>
              </div>
            )}
            {hasMore ? (
              <div className="category-more">
                <button
                  type="button"
                  className="btn ghost"
                  data-nav
                  disabled={more}
                  onClick={() => void load(page + 1, false, active)}
                >
                  {more ? '加载中…' : '加载更多'}
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="empty">
            <h3>暂无「{def.label}」内容</h3>
            <p>{emptyText}</p>
            <button type="button" className="btn ghost" data-nav onClick={onOpenSources}>
              切换片源
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
