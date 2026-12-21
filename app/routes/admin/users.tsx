import type { Route } from './+types/users';
import { data, Form, Link, useFetcher } from 'react-router';
import { and, count, desc, eq, like, or, sql } from 'drizzle-orm';
import {
  Crown,
  Search,
  Shield,
  ShieldAlert,
  UserCheck,
  UserX,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getDb } from '~/db/connection';
import { courses, users } from '~/db/schemas';
import { deleteUserAndRecords } from '~/db/delete-user.server';
import { handleDeleteUserAction } from './delete-user-action.server';
import { DeleteUserModal } from '~/components/admin/DeleteUserModal';
import { getUserFromRequest } from '~/utils/session.server';
import { useToast } from '~/utils/useToast';

const USERS_PAGE_SIZE = 20;

type ActionData = {
  success?: boolean;
  message?: string;
  error?: string;
  deletedUserId?: string;
  filesPending?: boolean;
};

const getPaginationHref = (query: string, page: number) => {
  const params = new URLSearchParams();

  if (query) {
    params.set('q', query);
  }

  if (page > 1) {
    params.set('page', String(page));
  }

  const search = params.toString();

  return search ? `/admin/users?${search}` : '/admin/users';
};

export const loader = async ({ request }: Route.LoaderArgs) => {
  const user = await getUserFromRequest(request);

  if (!user || !user.isAdmin || user.isBanned) {
    throw data({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const query = url.searchParams.get('q')?.trim() ?? '';
  const rawPage = Number(url.searchParams.get('page') ?? '1');
  const page =
    Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const db = getDb();
  const conditions = [];

  if (query) {
    const searchTerm = `%${query}%`;
    const fullName = sql<string>`${users.firstName} || ' ' || ${users.lastName}`;

    conditions.push(
      or(
        like(users.firstName, searchTerm),
        like(users.lastName, searchTerm),
        like(users.email, searchTerm),
        like(fullName, searchTerm),
      )!,
    );
  }

  const userQuery = db
    .select({
      id: users.id,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
      isAdmin: users.isAdmin,
      isDeactivated: users.isDeactivated,
      isBanned: users.isBanned,
      ownedCourses: sql<number>`(SELECT COUNT(*) FROM ${courses} WHERE ${courses.createdBy} = ${users.id})`,
    })
    .from(users);
  const countQuery = db.select({ total: count() }).from(users);

  if (conditions.length > 0) {
    const whereClause = and(...conditions);
    userQuery.where(whereClause);
    countQuery.where(whereClause);
  }

  const [{ total }] = await countQuery;
  const totalPages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedUsers = await userQuery
    .orderBy(desc(users.createdAt))
    .limit(USERS_PAGE_SIZE)
    .offset((currentPage - 1) * USERS_PAGE_SIZE);

  return {
    viewerId: user.id,
    users: pagedUsers,
    filters: {
      query,
    },
    pagination: {
      page: currentPage,
      pageSize: USERS_PAGE_SIZE,
      total,
      totalPages,
      hasPreviousPage: currentPage > 1,
      hasNextPage: currentPage < totalPages,
    },
  };
};

export const action = async ({ request }: Route.ActionArgs) => {
  const user = await getUserFromRequest(request);

  if (!user || !user.isAdmin || user.isBanned) {
    return data({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return data({ error: 'Invalid form data' }, { status: 400 });
  }
  const intent = formData.get('intent');
  const targetUserId = formData.get('userId');

  if (typeof targetUserId !== 'string' || targetUserId.length === 0) {
    return data({ error: 'User ID is required' }, { status: 400 });
  }

  if (intent === 'deleteUser') {
    return handleDeleteUserAction(
      request,
      user,
      formData,
      deleteUserAndRecords,
    );
  }

  const db = getDb();

  if (intent === 'toggleDeactivate') {
    const isDeactivated = formData.get('isDeactivated') === 'true';

    await db
      .update(users)
      .set({ isDeactivated: !isDeactivated })
      .where(eq(users.id, targetUserId));

    return data({
      success: true,
      message: `User ${!isDeactivated ? 'deactivated' : 'activated'}`,
    });
  }

  if (intent === 'toggleBan') {
    const isBanned = formData.get('isBanned') === 'true';

    await db
      .update(users)
      .set({ isBanned: !isBanned })
      .where(eq(users.id, targetUserId));

    return data({
      success: true,
      message: `User ${!isBanned ? 'banned' : 'unbanned'}`,
    });
  }

  if (intent === 'toggleAdmin') {
    const isAdmin = formData.get('isAdmin') === 'true';

    await db
      .update(users)
      .set({ isAdmin: !isAdmin })
      .where(eq(users.id, targetUserId));

    return data({
      success: true,
      message: `User ${!isAdmin ? 'made admin' : 'removed from admin'}`,
    });
  }

  return data({ error: 'Invalid intent' }, { status: 400 });
};

const StatusBadge = ({
  tone,
  children,
}: {
  tone: 'admin' | 'active' | 'deactivated' | 'banned';
  children: string;
}) => {
  const toneClasses = {
    admin: 'bg-sky-100 text-sky-700',
    active: 'bg-green-100 text-green-700',
    deactivated: 'bg-orange-100 text-orange-700',
    banned: 'bg-red-100 text-red-700',
  } satisfies Record<'admin' | 'active' | 'deactivated' | 'banned', string>;

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${toneClasses[tone]}`}
    >
      {children}
    </span>
  );
};

type AdminUser = Awaited<ReturnType<typeof loader>>['users'][number];

const UserRow = ({
  user,
  fetcher,
  viewerId,
  onDelete,
}: {
  user: AdminUser;
  viewerId: string;
  onDelete: (user: AdminUser) => void;
  fetcher: ReturnType<typeof useFetcher<ActionData>>;
}) => (
  <tr key={user.id} className='transition-colors hover:bg-black/[0.02]'>
    <td className='px-6 py-4 font-medium text-[#1a1a1a]'>
      <div className='min-w-0'>
        <Link
          to={`/profile/${user.id}`}
          className='truncate text-[#1a1a1a] transition-colors hover:text-[#5A5A40] hover:underline'
        >
          {user.firstName} {user.lastName}
        </Link>
        <p className='mt-1 text-xs text-black/40'>ID: {user.id.slice(0, 8)}</p>
      </div>
    </td>
    <td className='px-6 py-4'>
      <Link
        to={`/profile/${user.id}`}
        className='transition-colors hover:text-[#5A5A40] hover:underline'
      >
        {user.email}
      </Link>
    </td>
    <td className='px-6 py-4'>
      <div className='flex flex-wrap gap-2'>
        {user.isAdmin ? <StatusBadge tone='admin'>Admin</StatusBadge> : null}
        {user.isDeactivated ? (
          <StatusBadge tone='deactivated'>Deactivated</StatusBadge>
        ) : (
          <StatusBadge tone='active'>Active</StatusBadge>
        )}
        {user.isBanned ? <StatusBadge tone='banned'>Banned</StatusBadge> : null}
      </div>
    </td>
    <td className='px-6 py-4'>
      <div className='flex flex-wrap items-center justify-end gap-2'>
        <fetcher.Form method='post'>
          <input type='hidden' name='intent' value='toggleDeactivate' />
          <input type='hidden' name='userId' value={user.id} />
          <input
            type='hidden'
            name='isDeactivated'
            value={String(user.isDeactivated)}
          />
          <button
            type='submit'
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              user.isDeactivated
                ? 'bg-[#5A5A40] text-white hover:bg-[#4a4a35]'
                : 'bg-orange-100 text-orange-700 hover:bg-orange-200'
            }`}
          >
            {user.isDeactivated ? <UserCheck size={14} /> : <UserX size={14} />}
            {user.isDeactivated ? 'Activate' : 'Deactivate'}
          </button>
        </fetcher.Form>

        <fetcher.Form method='post'>
          <input type='hidden' name='intent' value='toggleBan' />
          <input type='hidden' name='userId' value={user.id} />
          <input type='hidden' name='isBanned' value={String(user.isBanned)} />
          <button
            type='submit'
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              user.isBanned
                ? 'bg-[#5A5A40] text-white hover:bg-[#4a4a35]'
                : 'bg-red-100 text-red-700 hover:bg-red-200'
            }`}
          >
            {user.isBanned ? <Shield size={14} /> : <ShieldAlert size={14} />}
            {user.isBanned ? 'Unban' : 'Ban'}
          </button>
        </fetcher.Form>

        <fetcher.Form method='post'>
          <input type='hidden' name='intent' value='toggleAdmin' />
          <input type='hidden' name='userId' value={user.id} />
          <input type='hidden' name='isAdmin' value={String(user.isAdmin)} />
          <button
            type='submit'
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              user.isAdmin
                ? 'bg-sky-100 text-sky-700 hover:bg-sky-200'
                : 'bg-[#5A5A40] text-white hover:bg-[#4a4a35]'
            }`}
          >
            <Crown size={14} />
            {user.isAdmin ? 'Remove Admin' : 'Make Admin'}
          </button>
        </fetcher.Form>
        {user.id !== viewerId && (
          <button
            type='button'
            disabled={fetcher.state !== 'idle'}
            onClick={() => onDelete(user)}
            className='flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50'
          >
            <Trash2 size={14} /> Delete
          </button>
        )}
      </div>
    </td>
  </tr>
);

export default function AdminUsersPage({ loaderData }: Route.ComponentProps) {
  const { users: allUsers, filters, pagination, viewerId } = loaderData;
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const deleteFetcher = useFetcher<ActionData>();
  const fetcher = useFetcher<ActionData>();
  const { showToast } = useToast();

  useEffect(() => {
    if (fetcher.state !== 'idle' || !fetcher.data) {
      return;
    }

    if (fetcher.data.success && fetcher.data.message) {
      showToast({ tone: 'success', message: fetcher.data.message });
    } else if (fetcher.data.error) {
      showToast({ tone: 'error', message: fetcher.data.error });
    }
  }, [fetcher.data, fetcher.state, showToast]);

  useEffect(() => {
    if (deleteFetcher.state !== 'idle' || !deleteFetcher.data) {
      return;
    }
    if (deleteFetcher.data.success && deleteFetcher.data.message) {
      showToast({
        tone: deleteFetcher.data.filesPending ? 'error' : 'success',
        message: deleteFetcher.data.message,
      });
    }
  }, [deleteFetcher.state, deleteFetcher.data, showToast]);

  return (
    <div className='relative mx-auto max-w-6xl flex-1 px-4 py-8'>
      <div className='mb-8'>
        <h1 className='font-serif text-4xl text-[#1a1a1a]'>Manage Users</h1>
        <p className='mt-2 text-black/60'>
          Administer the platform, ban abusive users, or deactivate accounts.
        </p>
      </div>

      <div className='mb-6 rounded-[24px] border border-black/5 bg-white p-4 shadow-sm sm:p-5'>
        <Form
          method='get'
          className='flex flex-col gap-3 md:flex-row md:items-center'
        >
          <label className='relative flex-1'>
            <Search
              size={16}
              className='pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-black/35'
            />
            <input
              type='search'
              name='q'
              defaultValue={filters.query}
              placeholder='Search by name or email'
              className='w-full rounded-2xl border border-black/10 bg-[#faf9f4] py-3 pr-4 pl-11 text-sm text-[#1a1a1a] transition outline-none focus:border-[#5A5A40]'
            />
          </label>
          <div className='flex items-center gap-3'>
            <button
              type='submit'
              className='rounded-2xl bg-[#5A5A40] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#4a4a35]'
            >
              Search
            </button>
            {filters.query ? (
              <Link
                to='/admin/users'
                className='rounded-2xl border border-black/10 px-5 py-3 text-sm font-semibold text-black/60 transition-colors hover:bg-black/5'
              >
                Clear
              </Link>
            ) : null}
          </div>
        </Form>

        <div className='mt-4 flex flex-col gap-2 text-sm text-black/50 sm:flex-row sm:items-center sm:justify-between'>
          <p>
            Showing{' '}
            <span className='font-semibold text-[#1a1a1a]'>
              {allUsers.length}
            </span>{' '}
            of{' '}
            <span className='font-semibold text-[#1a1a1a]'>
              {pagination.total}
            </span>{' '}
            users
          </p>
          <p>
            Page{' '}
            <span className='font-semibold text-[#1a1a1a]'>
              {pagination.page}
            </span>{' '}
            of{' '}
            <span className='font-semibold text-[#1a1a1a]'>
              {pagination.totalPages}
            </span>
          </p>
        </div>
      </div>

      <div className='overflow-hidden rounded-[24px] border border-black/5 bg-white shadow-sm'>
        <div className='overflow-x-auto'>
          <table className='w-full text-left text-sm text-black/60'>
            <thead className='bg-[#faf9f4] text-[11px] font-bold tracking-[0.2em] text-black/35 uppercase'>
              <tr>
                <th className='px-6 py-4'>User</th>
                <th className='px-6 py-4'>Email</th>
                <th className='px-6 py-4'>Status</th>
                <th className='px-6 py-4 text-right'>Actions</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-black/5'>
              {allUsers.map((user) => (
                <UserRow
                  key={user.id}
                  user={user}
                  fetcher={fetcher}
                  viewerId={viewerId}
                  onDelete={(target) => {
                    deleteFetcher.reset();
                    setDeleteTarget(target);
                  }}
                />
              ))}
              {allUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className='px-6 py-8 text-center text-black/40'
                  >
                    No users found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {deleteTarget &&
        deleteFetcher.data?.deletedUserId !== deleteTarget.id && (
          <DeleteUserModal
            key={deleteTarget.id}
            user={deleteTarget}
            busy={deleteFetcher.state !== 'idle'}
            error={deleteFetcher.data?.error}
            onCancel={() => setDeleteTarget(null)}
            onConfirm={(confirmation) => {
              deleteFetcher.submit(
                {
                  intent: 'deleteUser',
                  userId: deleteTarget.id,
                  confirmation,
                  ownedCourses: String(deleteTarget.ownedCourses),
                },
                { method: 'post' },
              );
            }}
          />
        )}
      <div className='mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <p className='text-sm text-black/45'>
          Use search to narrow down accounts, then page through the results.
        </p>
        <div className='flex items-center gap-3 self-end'>
          <Link
            to={getPaginationHref(filters.query, pagination.page - 1)}
            aria-disabled={!pagination.hasPreviousPage}
            className={`rounded-2xl px-4 py-2 text-sm font-semibold transition-colors ${
              pagination.hasPreviousPage
                ? 'border border-black/10 text-black/60 hover:bg-black/5'
                : 'pointer-events-none border border-black/5 text-black/25'
            }`}
          >
            Previous
          </Link>
          <Link
            to={getPaginationHref(filters.query, pagination.page + 1)}
            aria-disabled={!pagination.hasNextPage}
            className={`rounded-2xl px-4 py-2 text-sm font-semibold transition-colors ${
              pagination.hasNextPage
                ? 'bg-[#5A5A40] text-white hover:bg-[#4a4a35]'
                : 'pointer-events-none bg-black/5 text-black/25'
            }`}
          >
            Next
          </Link>
        </div>
      </div>
    </div>
  );
}
