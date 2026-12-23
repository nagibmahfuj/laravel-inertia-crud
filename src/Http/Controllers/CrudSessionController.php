<?php

namespace NagibMahfuj\Crud\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use NagibMahfuj\Crud\Services\BrowserSessionService;

/**
 * Native package controller for personal Active Browser Sessions (`/dashboard/account/sessions`).
 * Available to every authenticated user to inspect and revoke their own active devices.
 */
class CrudSessionController extends Controller
{
    public function __construct(protected BrowserSessionService $sessions)
    {
    }

    protected function isJsonApi(Request $request): bool
    {
        return $request->expectsJson() && !$request->header('X-Inertia');
    }

    public function index(Request $request): InertiaResponse|JsonResponse
    {
        $user = $request->user();
        if (!$user) {
            abort(401);
        }

        $data = [
            'sessions'             => $this->sessions->listForUser($user, $request),
            'driver'               => $this->sessions->driver(),
            'supportsMultiSession' => $this->sessions->supportsMultiSession(),
            'hasPassword'          => $this->sessions->userHasPassword($user),
            'sessionsBaseUrl'      => '/' . trim((string) config('crud.sessions.route_prefix', '/dashboard/account/sessions'), '/'),
        ];

        if ($this->isJsonApi($request)) {
            return response()->json($data);
        }

        $page = (string) config('crud.sessions.page', 'settings/sessions');

        return Inertia::render($page, $data);
    }

    public function destroy(Request $request, string $sessionId): RedirectResponse|JsonResponse
    {
        $user = $request->user();
        if (!$user) {
            abort(401);
        }

        $currentId = $request->session()->getId();
        if ($sessionId === $currentId) {
            $msg = 'You cannot revoke your current active session here. Use Log Out instead.';

            return $this->isJsonApi($request)
                ? response()->json(['message' => $msg, 'errors' => ['session' => [$msg]]], 422)
                : back()->with('error', $msg);
        }

        if ($error = $this->validatePasswordIfRequired($request, $user)) {
            return $error;
        }

        $revoked = $this->sessions->revokeSession($user, $sessionId, $currentId);
        $message = $revoked
            ? 'Browser session revoked.'
            : 'Session was already expired or not found.';

        return $this->isJsonApi($request)
            ? response()->json([
                'message'  => $message,
                'revoked'  => $revoked,
                'sessions' => $this->sessions->listForUser($user, $request),
            ])
            : back()->with('success', $message);
    }

    public function destroyOthers(Request $request): RedirectResponse|JsonResponse
    {
        $user = $request->user();
        if (!$user) {
            abort(401);
        }

        if ($error = $this->validatePasswordIfRequired($request, $user)) {
            return $error;
        }

        $password = is_string($request->input('password')) ? $request->input('password') : null;
        $count    = $this->sessions->logoutOtherSessions($user, $request->session()->getId(), $password);

        $message = $count > 0
            ? "Logged out {$count} other browser " . ($count === 1 ? 'session' : 'sessions') . '.'
            : 'All other browser sessions have been logged out.';

        return $this->isJsonApi($request)
            ? response()->json([
                'message'  => $message,
                'revoked'  => $count,
                'sessions' => $this->sessions->listForUser($user, $request),
            ])
            : back()->with('success', $message);
    }

    protected function validatePasswordIfRequired(
        Request $request,
        \Illuminate\Contracts\Auth\Authenticatable $user
    ): RedirectResponse|JsonResponse|null {
        if (!$this->sessions->userHasPassword($user)) {
            return null;
        }

        $validator = Validator::make($request->all(), [
            'password' => ['required', 'string'],
        ]);

        if ($validator->fails()) {
            return $this->isJsonApi($request)
                ? response()->json([
                    'message' => $validator->errors()->first(),
                    'errors'  => $validator->errors(),
                ], 422)
                : back()->withErrors($validator);
        }

        $password = (string) $request->input('password');
        if (!$this->sessions->verifyPassword($user, $password)) {
            $msg = 'The provided password does not match your current password.';

            return $this->isJsonApi($request)
                ? response()->json([
                    'message' => $msg,
                    'errors'  => ['password' => [$msg]],
                ], 422)
                : back()->withErrors(['password' => $msg]);
        }

        return null;
    }
}
