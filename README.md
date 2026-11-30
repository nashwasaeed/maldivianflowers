# A Little Island — flowers of the Maldives

Pick flowers from an island garden, arrange them in a vase, and share the bouquet as a link or a picture.
Plain HTML, CSS and JavaScript. No build step, no account needed to view it.

## Hosting (GitHub Pages)

Settings → Pages → Deploy from a branch → `main` / `(root)`.
`404.html` is a copy of `index.html`. It makes links like `/b/abc…` open the bouquet, so keep both files.

## Share links

Links look like `https://YOUR-NAME.github.io/REPO/b/…`. By default the whole bouquet is inside the link,
so it works with no server (but it is fairly long).

### Optional: really short links (`/b/k7x2p9qa`)

1. Make a free project at https://supabase.com.
2. In **SQL Editor**, run:

```sql
create table bouquets (id text primary key, code text not null, created_at timestamptz default now());
alter table bouquets enable row level security;
create policy "anyone can add" on bouquets for insert to anon with check (char_length(code) < 2000);
create policy "anyone can read" on bouquets for select to anon using (true);
```

3. In **Project Settings → API**, copy the Project URL and the `anon` public key.
4. Put them in `index.html` and `404.html`, in the line starting `var SHORT_DB = {"url": "", "key": ""};`.

If the database is unreachable the site falls back to the long link, so sharing never breaks.
