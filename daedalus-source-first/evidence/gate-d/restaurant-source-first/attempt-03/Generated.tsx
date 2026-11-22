import { useEffect, useState } from 'react';
import { block } from '@/components/ui';
import { block as blocks } from '@/components/blocks';
import { useProductCatalogue, useAnalyticsMetrics } from '@/lib/blocks/hooks';
import { toCatalogue, toMetrics } from '@/lib/adapters';
import { api } from '@/lib/api';
import { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';

const Generated = () => {
  const { items, status, error, reload } = useProductCatalogue();
  const { metrics, series, seriesLabel, title } = useAnalyticsMetrics();

  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (error) {
      reload();
    }
  }, [error, reload]);

  const handleMenuToggle = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-100">
      <header className="bg-white shadow-md p-4">
        <div className="flex justify-between items-center">
          <button onClick={handleMenuToggle} className="text-gray-700 hover:text-gray-900">
            <LucideIcon name="Menu" size={24} />
          </button>
          <motion.div
            className="flex items-center space-x-4"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            <motion.button
              className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
              whileTap={{ scale: 0.95 }}
              onClick={() => api.chat('Hello!')}
            >
              Chat with us
            </motion.button>
            <motion.button
              className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600"
              whileTap={{ scale: 0.95 }}
              onClick={() => api.sendChat('Order now!')}
            >
              Order now
            </motion.button>
          </motion.div>
        </div>
      </header>
      <main className="flex-1">
        <div className="container mx-auto py-6">
          <motion.div
            className="flex justify-center items-center mb-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <blocks.magnetic-button
              onClick={() => api.sendChat('Order now!')}
              maxDistance={100}
              strength={0.5}
            >
              Order now
            </blocks.magnetic-button>
          </motion.div>
          <motion.div
            className="flex justify-center items-center mb-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <blocks.product-catalogue
              items={items}
              status={status}
              error={error}
              onAdd={(item) => api.sendChat(`Add ${item.name} to cart!`)}
              onSelect={(item) => api.sendChat(`Select ${item.name}!`)}
              onRetry={reload}
            />
          </motion.div>
          <motion.div
            className="flex justify-center items-center mb-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <blocks.analytics-metrics
              title={title}
              description="Enjoy your meal!"
              metrics={metrics}
              series={series}
              seriesLabel={seriesLabel}
            />
          </motion.div>
        </div>
      </main>
      <footer className="bg-white shadow-md p-4 text-center">
        <p>&copy; 2023 Restaurant Name. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default Generated;
