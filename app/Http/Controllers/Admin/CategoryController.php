<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Support\CulturalRegion;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CategoryController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:120']]);
        $query = Category::with('parent:id,name')->withCount(['categorizedPublications as publications_count'])->orderBy('name');
        if (filled($filters['q'] ?? null)) {
            $query->where('name', 'like', '%'.$filters['q'].'%');
        }

        return Inertia::render('admin/categories/index', [
            'categories' => $query->paginate(20)->withQueryString(),
            'filters' => $filters,
            // Only first-level subjects may hold others: two levels keep the menus readable.
            'parents' => Category::query()->whereNull('parent_id')->orderBy('name')->get(['id', 'name', 'slug']),
            'sections' => array_keys(CulturalRegion::SECTIONS),
        ]);
    }

    public function store(Request $r): RedirectResponse
    {
        $d = $r->validate(['name' => 'required|string|max:100', 'description' => 'nullable|string|max:250', 'parent_id' => ['nullable', 'integer', Rule::exists('categories', 'id')->whereNull('parent_id')]]);
        $base = Str::slug($d['name']);
        $d['slug'] = $base;
        $suffix = 2;
        while (Category::where('slug', $d['slug'])->exists()) {
            $d['slug'] = $base.'-'.$suffix++;
        }
        Category::create($d);

        return back()->with('success', 'Assunto criado.');
    }

    /** Moves a subject under another one, or back to the first level. */
    public function update(Request $request, Category $category): RedirectResponse
    {
        $data = $request->validate(['parent_id' => ['nullable', 'integer', Rule::exists('categories', 'id')->whereNull('parent_id'), Rule::notIn([$category->id])]]);
        if (filled($data['parent_id'] ?? null) && $category->children()->exists()) {
            return back()->withErrors(['parent_id' => 'Este assunto já reúne outros e não pode ficar dentro de um terceiro.']);
        }
        if (filled($data['parent_id'] ?? null) && isset(CulturalRegion::SECTIONS[$category->slug])) {
            return back()->withErrors(['parent_id' => 'As seções da Cultura Regional ficam no primeiro nível.']);
        }
        $category->update(['parent_id' => $data['parent_id'] ?? null]);

        return back()->with('success', 'Assunto atualizado.');
    }

    public function destroy(Category $category): RedirectResponse
    {
        if (isset(CulturalRegion::SECTIONS[$category->slug])) {
            return back()->withErrors(['category' => 'As seções da Cultura Regional não podem ser excluídas: o menu e a página da área dependem delas.']);
        }
        $category->delete();

        return back()->with('success', 'Assunto removido.');
    }
}
