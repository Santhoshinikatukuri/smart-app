"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";

type Bookmark = {
  id: string;
  title: string;
  url: string;
};

export default function Dashboard() {
  const router = useRouter();

  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadBookmarks = async (userId: string) => {
    const { data } = await supabase
      .from("bookmarks")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    setBookmarks(data || []);
  };

  useEffect(() => {
    let channel: any;

    const init = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.push("/");
        return;
      }

      const userId = session.user.id;
      await loadBookmarks(userId);

      channel = supabase
        .channel("bookmarks-realtime")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "bookmarks",
            filter: `user_id=eq.${userId}`,
          },
          () => loadBookmarks(userId)
        )
        .subscribe();
    };

    init();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [router]);

  const addOrUpdate = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    if (editingId) {
      await supabase
        .from("bookmarks")
        .update({ title, url })
        .eq("id", editingId);
      setEditingId(null);
    } else {
      await supabase.from("bookmarks").insert({
        title,
        url,
        user_id: user.id,
      });
    }

    setTitle("");
    setUrl("");
  };

  const editBookmark = (b: Bookmark) => {
    setEditingId(b.id);
    setTitle(b.title);
    setUrl(b.url);
  };

  const deleteBookmark = async (id: string) => {
    await supabase.from("bookmarks").delete().eq("id", id);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const filtered = bookmarks.filter(
    (b) =>
      b.title.toLowerCase().includes(search.toLowerCase()) ||
      b.url.toLowerCase().includes(search.toLowerCase())
  );
return (
  <div className="min-h-screen bg-gray-100">
    {/* Header */}
    <header className="bg-white border-b">
      <div className="max-w-4xl mx-auto px-6 py-4 flex justify-between items-center">
        <h1 className="text-xl font-semibold text-gray-800">
          Smart Bookmarks
        </h1>
        <button
          onClick={logout}
          className="text-sm text-red-500 hover:underline"
        >
          Sign out
        </button>
      </div>
    </header>

    {/* Main */}
    <main className="max-w-4xl mx-auto px-6 py-8">
      {/* Add Bookmark Card */}
      <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
        <h2 className="text-lg font-medium mb-4 text-gray-700">
          Add Bookmark
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            className="border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            className="border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="https://example.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button
            onClick={addOrUpdate}
            disabled={!title || !url}
            className="bg-blue-600 text-white rounded-md px-4 py-2 font-medium disabled:opacity-50 hover:bg-blue-700"
          >
            {editingId ? "Update" : "Add"}
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="mb-4">
        <input
          className="w-full border rounded-md px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Search bookmarks..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Bookmarks List */}
      <div className="bg-white rounded-lg shadow-sm divide-y">
        {filtered.length === 0 && (
          <p className="p-6 text-gray-500 text-center">
            No bookmarks yet
          </p>
        )}

        {filtered.map((b) => (
          <div
            key={b.id}
            className="p-4 flex justify-between items-center hover:bg-gray-50"
          >
            <div>
              <a
                href={b.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-blue-600 hover:underline"
              >
                {b.title}
              </a>
              <p className="text-sm text-gray-500 truncate max-w-md">
                {b.url}
              </p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => editBookmark(b)}
                className="text-sm text-gray-600 hover:text-blue-600"
              >
                Edit
              </button>
              <button
                onClick={() => deleteBookmark(b.id)}
                className="text-sm text-red-500 hover:underline"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </main>
  </div>
);
}