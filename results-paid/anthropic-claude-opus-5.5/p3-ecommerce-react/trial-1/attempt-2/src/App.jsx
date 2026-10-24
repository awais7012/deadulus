import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import './App.css'
import { categories, productMap, products } from './data/products'
import { formatPrice } from './utils/format'
import ProductCard from './components/