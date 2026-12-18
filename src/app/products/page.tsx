
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Product = {
  _id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  stock: number;
};

const PRODUCTS_PER_PAGE = 6;

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingProduct, setEditingProduct] =
    useState<Product | null>(null);

  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  // Fetch all products from the backend.
  const fetchProducts = useCallback(async () => {
    // setLoading(true);
    // setError("");

    try {
      const response = await fetch("/api/products", {
        cache: "no-store"
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to fetch products.");
      }

      setProducts(
        Array.isArray(result.products) ? result.products : []
      );
    } catch (err) {
      console.error("[Products Page]", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading products."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Get unique categories for the filter.
  const categories = useMemo(() => {
    return [
      "All",
      ...Array.from(
        new Set(products.map((product) => product.category))
      ).sort()
    ];
  }, [products]);

  // Search and filter products.
  const filteredProducts = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(searchText) ||
        product.description.toLowerCase().includes(searchText);

      const matchesCategory =
        category === "All" || product.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, category]);

  // Calculate pagination.
  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE)
  );

  const safePage = Math.min(currentPage, totalPages);

  const startIndex = (safePage - 1) * PRODUCTS_PER_PAGE;

  const displayedProducts = filteredProducts.slice(
    startIndex,
    startIndex + PRODUCTS_PER_PAGE
  );

  // Reset pagination when searching or filtering.
  function handleSearch(value: string) {
    setSearch(value);
    setCurrentPage(1);
  }

  function handleCategoryChange(value: string) {
    setCategory(value);
    setCurrentPage(1);
  }

  // Update an existing product.
  async function handleUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingProduct) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const formData = new FormData(event.currentTarget);

    const updatedProduct = {
      name: String(formData.get("name") || "").trim(),
      description: String(formData.get("description") || "").trim(),
      price: Number(formData.get("price")),
      category: String(formData.get("category") || "").trim(),
      stock: Number(formData.get("stock"))
    };

    try {
      const response = await fetch(
        `/api/products/${editingProduct._id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(updatedProduct)
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to update product.");
      }

      setEditingProduct(null);
      setSuccess("Product updated successfully.");

      await fetchProducts();
    } catch (err) {
      console.error("[Product Update]", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to update product."
      );
    } finally {
      setSaving(false);
    }
  }

  // Delete a product.
  async function handleDelete(product: Product) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?`
    );

    if (!confirmed) return;

    setDeletingId(product._id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/products/${product._id}`,
        {
          method: "DELETE"
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to delete product.");
      }

      setSuccess("Product deleted successfully.");

      await fetchProducts();
    } catch (err) {
      console.error("[Product Delete]", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete product."
      );
    } finally {
      setDeletingId("");
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div>
            <Link
              href="/dashboard"
              className="text-2xl font-bold text-slate-900"
            >
              ProductHub
            </Link>

            <p className="mt-1 text-sm text-slate-500">
              Product management
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard"
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Dashboard
            </Link>

            <Link
              href="/redis-lab"
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Redis Lab
            </Link>

            <Link
              href="/"
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Add Product
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        {/* Page heading */}
        <section className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">
            Products Management
          </h1>

          <p className="mt-2 text-slate-600">
            Search, filter, edit and manage all your products.
          </p>
        </section>

        {/* Statistics */}
        <section className="mb-8 grid gap-5 sm:grid-cols-2">
          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              Total Products
            </p>

            <p className="mt-3 text-3xl font-bold text-slate-900">
              {loading ? "..." : products.length}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              Filtered Products
            </p>

            <p className="mt-3 text-3xl font-bold text-slate-900">
              {loading ? "..." : filteredProducts.length}
            </p>
          </div>
        </section>

        {/* Search and filters */}
        <section className="mb-6 rounded-xl border bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label
                htmlFor="product-search"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Search Products
              </label>

              <input
                id="product-search"
                type="text"
                value={search}
                onChange={(event) => handleSearch(event.target.value)}
                placeholder="Search by product name or description..."
                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="category-filter"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Filter by Category
              </label>

              <select
                id="category-filter"
                value={category}
                onChange={(event) =>
                  handleCategoryChange(event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500"
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-500">
              Showing {filteredProducts.length} matching product(s)
            </p>

            <button
              onClick={() => {
                setSearch("");
                setCategory("All");
                setCurrentPage(1);
              }}
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              Clear Filters
            </button>
          </div>
        </section>

        {/* Notifications */}
        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {success}
          </div>
        )}

        {/* Products list */}
        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                All Products
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Manage your stored products.
              </p>
            </div>

            <button
              // onClick={fetchProducts}
              // disabled={loading}
              onClick={() => {
  setLoading(true);
  setError("");
  void fetchProducts();
}}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? "Loading..." : "↻ Refresh"}
            </button>
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-500">
              Loading products...
            </div>
          ) : displayedProducts.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-lg font-semibold text-slate-800">
                No products found
              </p>

              <p className="mt-2 text-sm text-slate-500">
                Try changing your search or category filter.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {displayedProducts.map((product) => (
                  <article
                    key={product._id}
                    className="flex flex-col rounded-xl border border-slate-200 p-5 transition hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-bold text-slate-900">
                        {product.name}
                      </h3>

                      <span className="shrink-0 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                        Stock: {product.stock}
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-medium text-blue-600">
                      {product.category}
                    </p>

                    <p className="mt-3 min-h-12 text-sm text-slate-600">
                      {product.description}
                    </p>

                    <div className="mt-auto flex items-center justify-between border-t pt-5">
                      <p className="text-xl font-bold text-slate-900">
                        {Number(product.price).toLocaleString("en-IN", {
                          style: "currency",
                          currency: "INR",
                          maximumFractionDigits: 2
                        })}
                      </p>

                      <div className="flex gap-2">
                        <button
                          onClick={() => setEditingProduct(product)}
                          className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-50"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => handleDelete(product)}
                          disabled={deletingId === product._id}
                          className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          {deletingId === product._id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {/* Pagination */}
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t pt-5">
                <p className="text-sm text-slate-500">
                  Page {safePage} of {totalPages}
                </p>

                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      setCurrentPage((page) => Math.max(1, page - 1))
                    }
                    disabled={safePage === 1}
                    className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>

                  <button
                    onClick={() =>
                      setCurrentPage((page) =>
                        Math.min(totalPages, page + 1)
                      )
                    }
                    disabled={safePage === totalPages}
                    className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-8 w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Edit Product
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Update your product information.
                </p>
              </div>

              <button
                onClick={() => setEditingProduct(null)}
                disabled={saving}
                className="text-2xl text-slate-500 hover:text-slate-900"
                aria-label="Close edit form"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-semibold">
                  Product Name
                </label>

                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={100}
                  defaultValue={editingProduct.name}
                  className="w-full rounded-lg border px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold">
                  Description
                </label>

                <textarea
                  name="description"
                  required
                  minLength={2}
                  maxLength={1000}
                  rows={3}
                  defaultValue={editingProduct.description}
                  className="w-full rounded-lg border px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-semibold">
                    Price (₹)
                  </label>

                  <input
                    name="price"
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    defaultValue={editingProduct.price}
                    className="w-full rounded-lg border px-4 py-3 outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-semibold">
                    Stock
                  </label>

                  <input
                    name="stock"
                    type="number"
                    required
                    min="0"
                    step="1"
                    defaultValue={editingProduct.stock}
                    className="w-full rounded-lg border px-4 py-3 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold">
                  Category
                </label>

                <input
                  name="category"
                  required
                  minLength={2}
                  maxLength={60}
                  defaultValue={editingProduct.category}
                  className="w-full rounded-lg border px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 border-t pt-5">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  disabled={saving}
                  className="rounded-lg border px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
