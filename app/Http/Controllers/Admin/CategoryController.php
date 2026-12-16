<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Support\CulturalRegion;
use App\Support\Recipes\Flavors;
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
            'sections' => [...array_keys(CulturalRegion::SECTIONS), Flavors::ROOT],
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
        if (filled($data['parent_id'] ?? null) && self::isFixed($category)) {
            return back()->withErrors(['parent_id' => 'As seções da Cultura Regional e Sabores da Terra ficam no primeiro nível.']);
        }
        $category->update(['parent_id' => $data['parent_id'] ?? null]);

        return back()->with('success', 'Assunto atualizado.');
    }

    public function destroy(Category $category): RedirectResponse
    {
        if (self::isFixed($category)) {
            return back()->withErrors(['category' => 'As seções da Cultura Regional e o assunto Sabores da Terra não podem ser excluídos: o menu e as páginas das áreas dependem deles.']);
        }
        $category->delete();

        return back()->with('success', 'Assunto removido.');
    }

    /** Subjects the public areas are built on. */
    private static function isFixed(Category $category): bool
    {
        return isset(CulturalRegion::SECTIONS[$category->slug]) || $category->slug === Flavors::ROOT;
    }
}
