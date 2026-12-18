<?php

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Facades\App;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->withoutVite();
});

it('defaults to spanish', function () {
    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('welcome')
            ->where('locale', 'es')
            ->where('locales', ['es', 'en'])
            ->has('canRegister'));
});

it('switches locale via query and persists it in session', function () {
    $this->get('/?lang=en')->assertSessionHas('locale', 'en');

    $this->get(route('home'))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'en'));
});

it('ignores unsupported locales', function () {
    $this->get('/?lang=fr')->assertSessionHas('locale', 'es');

    $this->get(route('home'))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'es'));
});

it('uses the locale stored in session', function () {
    $this->withSession(['locale' => 'en'])->get(route('home'))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'en'));
});

it('fires localization on auth and authenticated shell routes', function () {
    $this->get(route('login'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'es'));

    $this->get(route('login', ['lang' => 'en']))
        ->assertOk()
        ->assertSee('lang="en"', false)
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'en'));

    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'en'));
});

it('never exposes raw framework translation keys', function () {
    $keys = [
        'auth.failed',
        'auth.password',
        'auth.throttle',
        'validation.required',
        'validation.email',
        'validation.password.mixed',
        'passwords.reset',
        'passwords.sent',
        'passwords.user',
        'pagination.previous',
        'The provided two factor authentication code was invalid.',
        'The provided two factor recovery code was invalid.',
        'The provided password was incorrect.',
        'The :attribute must be at least :length characters.',
        'Reset Password Notification',
        'Verify Email Address',
        'Hello!',
        'Regards,',
    ];

    foreach (['es', 'en'] as $locale) {
        App::setLocale($locale);

        foreach ($keys as $key) {
            $translation = __($key);

            expect($translation)->toBeString()->not->toBe('');

            if ($locale === 'es') {
                expect($translation)->not->toBe($key, "es: {$key}");
            }
        }
    }
});

it('localizes authentication errors in spanish and english', function () {
    $user = User::factory()->create();

    $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ])->assertSessionHasErrors([
        'email' => 'Estas credenciales no coinciden con nuestros registros.',
    ]);

    $this->get('/login?lang=en')->assertOk();

    $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ])->assertSessionHasErrors([
        'email' => 'These credentials do not match our records.',
    ]);

    $this->post(route('login.store'), [
        'email' => $user->email,
    ])->assertSessionHasErrors([
        'password' => 'The password field is required.',
    ]);
});

it('renders password reset and verification emails in the active locale', function () {
    $user = User::factory()->create();

    $expected = [
        'es' => [
            'resetSubject' => 'Notificación de restablecimiento de contraseña',
            'resetAction' => 'Restablecer contraseña',
            'verifySubject' => 'Verificar dirección de correo',
        ],
        'en' => [
            'resetSubject' => 'Reset Password Notification',
            'resetAction' => 'Reset Password',
            'verifySubject' => 'Verify Email Address',
        ],
    ];

    foreach ($expected as $locale => $strings) {
        App::setLocale($locale);

        $reset = (new ResetPassword('token'))->toMail($user);
        expect($reset->subject)->toBe($strings['resetSubject'])
            ->and($reset->actionText)->toBe($strings['resetAction'])
            ->and($reset->introLines)->not->toBeEmpty()
            ->and($reset->outroLines)->not->toBeEmpty();

        $verify = (new VerifyEmail)->toMail($user);
        expect($verify->subject)->toBe($strings['verifySubject'])
            ->and($verify->introLines)->not->toBeEmpty()
            ->and($verify->outroLines)->not->toBeEmpty();
    }
});
