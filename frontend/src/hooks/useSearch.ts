import { useMemo } from 'react';

export const useSearch = <T>(
  items: T[],
  searchFields: (keyof T)[],
  searchQuery: string,
) => {
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) {
      return items;
    }

    const query = searchQuery.toLowerCase().trim();

    return items.filter((item) => {
      return searchFields.some((field) => {
        const value = item[field];
        if (value === null || value === undefined) {
          return false;
        }
        return String(value).toLowerCase().includes(query);
      });
    });
  }, [items, searchFields, searchQuery]);

  return filteredItems;
};

