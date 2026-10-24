import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import './App.css'
import { categories, productMap, products } from './data/products'
import { formatPrice } from './utils/format'
import ProductCard from './components/ProductCard'
import CartPanel from './components/CartPanel'
import Toasts from './components/Toasts'
import { CartIcon, CloseIcon, SearchIcon, TruckIcon } from './components/Icons'

const MAX_QTY = 10
const FREE_SHIPPING = 150
const SHIPPING_FEE = 9.99
const TAX_RATE = 0.08
const STORAGE_KEY = 'novastore-cart-v1'

const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
]

function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    const clean = {}
    for (const [id, qty] of Object.entries(raw)) {
      const n = Math.floor(Number(qty))
      if (productMap[id] && n > 0) clean[id] = Math.min(n, MAX_QTY)
    }
    return clean
  } catch {
    return {}
  }
}

function without(state, id) {
  const next = { ...state }
  delete next[id]
  return next
}

function cartReducer(state, action) {
  const current = state[action.id] || 0
  switch (action.type) {
    case 'add':
      if (current >= MAX_QTY) return state
      return { ...state, [action.id]: current + 1 }
    case 'decrement':
      if (current <= 1) return without(state, action.id)
      return { ...state, [action.id]: current - 1 }
    case 'remove':
      return without(state, action.id)
    case 'restore':
      return { ...state, [action.id]: action.qty }
    case 'replace':
      return { ...action.cart }
    case 'clear':
      return {}
    default:
      return state
  }
}

export default function App() {
  const [cart, dispatch] = useReducer(cartReducer, undefined, loadCart)
  const [cartOpen, setCartOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState('featured')
  const [toasts, setToasts] = useState([])
  const [checkoutState, setCheckoutState] = useState('idle')
  const [bump, setBump] = useState(0)

  const toastId = useRef(0)
  const checkoutTimer = useRef(null)
  const searchRef = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
    } catch {
      /* storage unavailable */
    }
  }, [cart])

  useEffect(() => () => clearTimeout(checkoutTimer.current), [])

  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((ts) => ts.filter((t) => t.id !== id))
  }, [])

  const pushToast = useCallback((toast) => {
    const id = ++toastId.current
    setToasts((ts) => [...ts.slice(-2), { id, ...toast }])
  }, [])

  const openCart = useCallback(() => setCartOpen(true), [])

  const closeCart = useCallback(() => {
    setCartOpen(false)
    setCheckoutState((s) => (s === 'success' ? 'idle' : s))
  }, [])

  const items = useMemo(
    () =>
      Object.entries(cart)
        .filter(([id]) => productMap[id])
        .map(([id, qty]) => ({ product: productMap[id], qty })),
    [cart]
  )

  const itemCount = items.reduce((n, i) => n + i.qty, 0)

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, i) => sum + i.product.price * i.qty, 0)
    const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING ? 0 : SHIPPING_FEE
    const tax = Math.round(subtotal * TAX_RATE * 100) / 100
    return { subtotal, shipping, tax, total: subtotal + shipping + tax }
  }, [items])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = products.filter(
      (p) =>
        (category === 'All' || p.category === category) &&
        (!q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
    )
    if (sort === 'price-asc') return [...list].sort((a, b) => a.price - b.price)
    if (sort === 'price-desc') return [...list].sort((a, b) => b.price - a.price)
    if (sort === 'rating') return [...list].sort((a, b) => b.rating - a.rating)
    return list
  }, [query, category, sort])

  const add = (product) => {
    const q = cart[product.id] || 0
    if (q >= MAX_QTY) {
      pushToast({ message: `Limit of ${MAX_QTY} per item`, variant: 'info' })
      return
    }
    dispatch({ type: 'add', id: product.id })
    setBump((b) => b + 1)
    if (q === 0) {
      pushToast({
        message: `${product.name} added to cart`,
        action: { label: 'View cart', onClick: openCart },
      })
    }
  }

  const increment = (id) => add(productMap[id])

  const remove = (id) => {
    const q = cart[id]
    if (!q) return
    dispatch({ type: 'remove', id })
    pushToast({
      message: `${productMap[id].name} removed`,
      variant: 'info',
      duration: 5000,
      action: { label: 'Undo', onClick: () => dispatch({ type: 'restore', id, qty: q }) },
    })
  }

  const decrement = (id) => {
    if ((cart[id] || 0) <= 1) remove(id)
    else dispatch({ type: 'decrement', id })
  }

  const clearCart = () => {
    const snapshot = cart
    dispatch({ type: 'clear' })
    pushToast({
      message: 'Cart cleared',
      variant: 'info',
      duration: 5000,
      action: { label: 'Undo', onClick: () => dispatch({ type: 'replace', cart: snapshot }) },
    })
  }

  const checkout = () => {
    setCheckoutState('processing')
    checkoutTimer.current = setTimeout(() => {
      dispatch({ type: 'clear' })
      setCheckoutState('success')
    }, 