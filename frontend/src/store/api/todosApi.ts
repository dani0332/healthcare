import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './axios-base-query';
import type {
  Todo,
  TodoCreateInput,
  TodoOverdueCountQuery,
  TodoOverdueCountResponse,
  TodoQuery,
  TodoUpdateInput,
} from '@/types/todos';

type TodoDeleteResponse = {
  message?: string;
};

function stripLiveUnsupportedTodoFields<T extends TodoCreateInput | TodoUpdateInput>(body: T) {
  const safeBody: Record<string, unknown> = { ...body };
  delete safeBody.assignedProfileId;
  return safeBody;
}

export const todosApi = createApi({
  reducerPath: 'todosApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Todos'],
  endpoints: (builder) => ({
    getTodos: builder.query<Todo[], TodoQuery | void>({
      query: (query) => ({
        url: '/todos',
        method: 'GET',
        params: query,
      }),
      providesTags: (result) =>
        result
          ? [{ type: 'Todos', id: 'LIST' }, ...result.map((todo) => ({ type: 'Todos' as const, id: todo.id }))]
          : [{ type: 'Todos', id: 'LIST' }],
    }),
    getOverdueTodoCount: builder.query<TodoOverdueCountResponse, TodoOverdueCountQuery | void>({
      query: (query) => ({
        url: '/todos/overdue-count',
        method: 'GET',
        params: query,
      }),
      providesTags: [{ type: 'Todos', id: 'OVERDUE' }],
    }),
    getTodo: builder.query<Todo, string>({
      query: (todoId) => ({
        url: `/todos/${encodeURIComponent(todoId)}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, todoId) => [{ type: 'Todos', id: todoId }],
    }),
    createTodo: builder.mutation<Todo, TodoCreateInput>({
      query: (body) => ({
        url: '/todos',
        method: 'POST',
        data: stripLiveUnsupportedTodoFields(body),
      }),
      invalidatesTags: [
        { type: 'Todos', id: 'LIST' },
        { type: 'Todos', id: 'OVERDUE' },
      ],
    }),
    updateTodo: builder.mutation<Todo, { todoId: string; data: TodoUpdateInput }>({
      query: ({ todoId, data }) => ({
        url: `/todos/${encodeURIComponent(todoId)}`,
        method: 'PATCH',
        data: stripLiveUnsupportedTodoFields(data),
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Todos', id: 'LIST' },
        { type: 'Todos', id: 'OVERDUE' },
        { type: 'Todos', id: arg.todoId },
      ],
    }),
    deleteTodo: builder.mutation<TodoDeleteResponse, string>({
      query: (todoId) => ({
        url: `/todos/${encodeURIComponent(todoId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, todoId) => [
        { type: 'Todos', id: 'LIST' },
        { type: 'Todos', id: 'OVERDUE' },
        { type: 'Todos', id: todoId },
      ],
    }),
  }),
});

export const {
  useCreateTodoMutation,
  useDeleteTodoMutation,
  useGetOverdueTodoCountQuery,
  useGetTodoQuery,
  useGetTodosQuery,
  useUpdateTodoMutation,
} = todosApi;
